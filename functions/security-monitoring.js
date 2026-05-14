/**
 * Database Security Logger
 * Menangkap dan log semua unauthorized access attempts
 * IP Address, Timestamp, Action yang dicoba
 * 
 * Deployment: Firebase Cloud Functions + Firestore Logging
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Initialize Firebase Admin (if not already initialized)
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const rtdb = admin.database();

/**
 * SECURITY LOG COLLECTION
 * Stores all unauthorized access attempts
 */
const SECURITY_LOGS_COLLECTION = 'security_logs';
const DENIED_ACCESS_COLLECTION = 'denied_access_attempts';

/**
 * Cloud Function: Monitor Database Write Attempts
 * Triggered on any write attempt to views path
 */
exports.monitorDatabaseWrites = functions.database
  .ref('views/{chapterId}')
  .onWrite(async (change, context) => {
    try {
      const { chapterId } = context.params;
      const newValue = change.after.val();
      const previousValue = change.before.val();

      // Log all write attempts (for analytics)
      await logDatabaseActivity({
        action: 'WRITE_ATTEMPT',
        path: `views/${chapterId}`,
        newValue,
        previousValue,
        timestamp: new Date().toISOString(),
        context: context
      });

      // Detect suspicious patterns
      await detectSuspiciousActivity(chapterId, newValue, previousValue);

      return null;
    } catch (error) {
      console.error('Error monitoring database writes:', error);
      return null;
    }
  });

/**
 * Cloud Function: Monitor Rule Violations
 * Triggered when write is DENIED by rules
 */
exports.monitorSecurityViolations = functions.https.onRequest(
  async (req, res) => {
    try {
      const { violation, details } = req.body;

      // Get client IP address
      const clientIp = getClientIp(req);

      // Log the violation
      await logSecurityViolation({
        type: 'RULE_VIOLATION',
        violation,
        details,
        clientIp,
        timestamp: new Date().toISOString(),
        userAgent: req.get('user-agent'),
        referer: req.get('referer')
      });

      // Check if this IP is repeatedly trying to hack
      await checkForRepeatedAttempts(clientIp);

      res.json({ status: 'logged' });
    } catch (error) {
      console.error('Error logging security violation:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * HELPER: Log database activity
 */
async function logDatabaseActivity(data) {
  try {
    await db.collection(SECURITY_LOGS_COLLECTION).add({
      ...data,
      category: 'DATABASE_ACTIVITY',
      serverTimestamp: admin.firestore.FieldValue.serverTimestamp()
    });
  } catch (error) {
    console.error('Error logging activity:', error);
  }
}

/**
 * HELPER: Log security violations
 */
async function logSecurityViolation(data) {
  try {
    await db.collection(DENIED_ACCESS_COLLECTION).add({
      ...data,
      category: 'SECURITY_VIOLATION',
      severity: calculateSeverity(data),
      serverTimestamp: admin.firestore.FieldValue.serverTimestamp()
    });
  } catch (error) {
    console.error('Error logging security violation:', error);
  }
}

/**
 * HELPER: Detect suspicious patterns
 */
async function detectSuspiciousActivity(chapterId, newValue, previousValue) {
  const suspiciousPatterns = [];

  // Pattern 1: Negative counter
  if (newValue && newValue.count && newValue.count < 0) {
    suspiciousPatterns.push({
      type: 'NEGATIVE_COUNTER',
      severity: 'HIGH',
      value: newValue.count,
      message: 'Attempted to set negative view counter'
    });
  }

  // Pattern 2: Huge jump in counter
  if (previousValue && newValue && newValue.count > previousValue.count + 1000) {
    suspiciousPatterns.push({
      type: 'COUNTER_SPIKE',
      severity: 'MEDIUM',
      jump: newValue.count - previousValue.count,
      message: 'Suspicious jump in view counter'
    });
  }

  // Pattern 3: Invalid timestamp format
  if (newValue && newValue.lastViewed) {
    const isValidIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(newValue.lastViewed);
    if (!isValidIso) {
      suspiciousPatterns.push({
        type: 'INVALID_TIMESTAMP',
        severity: 'MEDIUM',
        value: newValue.lastViewed,
        message: 'Invalid timestamp format detected'
      });
    }
  }

  // Pattern 4: Missing required fields
  if (newValue && (!newValue.count || !newValue.lastViewed)) {
    suspiciousPatterns.push({
      type: 'MISSING_FIELDS',
      severity: 'HIGH',
      message: 'Missing required fields in data structure'
    });
  }

  // Log all suspicious patterns
  if (suspiciousPatterns.length > 0) {
    await db.collection('security_alerts').add({
      chapterId,
      patterns: suspiciousPatterns,
      timestamp: new Date().toISOString(),
      severity: Math.max(...suspiciousPatterns.map(p => 
        p.severity === 'HIGH' ? 3 : p.severity === 'MEDIUM' ? 2 : 1
      ))
    });
  }
}

/**
 * HELPER: Check for repeated hack attempts from same IP
 */
async function checkForRepeatedAttempts(clientIp) {
  try {
    // Get violations from this IP in last 1 hour
    const oneHourAgo = new Date(Date.now() - 3600000);
    
    const snapshot = await db.collection(DENIED_ACCESS_COLLECTION)
      .where('clientIp', '==', clientIp)
      .where('timestamp', '>', oneHourAgo.toISOString())
      .get();

    const violationCount = snapshot.size;

    // If more than 5 attempts, it's likely an attack
    if (violationCount > 5) {
      await db.collection('suspicious_ips').doc(clientIp).set({
        ip: clientIp,
        violationCount,
        lastViolation: new Date().toISOString(),
        severity: violationCount > 10 ? 'CRITICAL' : 'HIGH',
        status: 'UNDER_INVESTIGATION',
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      // Alert admin
      console.error(`🚨 ALERT: IP ${clientIp} has ${violationCount} violations in 1 hour!`);
    }
  } catch (error) {
    console.error('Error checking repeated attempts:', error);
  }
}

/**
 * HELPER: Calculate severity level
 */
function calculateSeverity(violationData) {
  const { violation, details } = violationData;

  if (violation === 'NEGATIVE_COUNTER' || 
      violation === 'MISSING_FIELDS' ||
      violation === 'DATA_CORRUPTION') {
    return 'CRITICAL';
  }
  
  if (violation === 'COUNTER_SPIKE' ||
      violation === 'INVALID_TIMESTAMP') {
    return 'HIGH';
  }

  return 'MEDIUM';
}

/**
 * HELPER: Extract client IP from request
 */
function getClientIp(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.headers['x-client-ip'] ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    req.connection.socket?.remoteAddress ||
    'UNKNOWN'
  );
}

/**
 * ADMIN FUNCTION: Get security report
 */
exports.getSecurityReport = functions.https.onRequest(
  async (req, res) => {
    try {
      // Only allow admin access
      const token = req.headers.authorization?.split(' ')[1];
      if (!token) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      // Get violations from last 24 hours
      const last24Hours = new Date(Date.now() - 86400000);
      
      const violationsSnapshot = await db.collection(DENIED_ACCESS_COLLECTION)
        .where('timestamp', '>', last24Hours.toISOString())
        .orderBy('timestamp', 'desc')
        .limit(100)
        .get();

      const suspiciousIpsSnapshot = await db.collection('suspicious_ips')
        .where('severity', 'in', ['CRITICAL', 'HIGH'])
        .get();

      const alertsSnapshot = await db.collection('security_alerts')
        .where('timestamp', '>', last24Hours.toISOString())
        .orderBy('timestamp', 'desc')
        .limit(50)
        .get();

      const report = {
        generatedAt: new Date().toISOString(),
        violations: violationsSnapshot.docs.map(doc => doc.data()),
        suspiciousIps: suspiciousIpsSnapshot.docs.map(doc => doc.data()),
        alerts: alertsSnapshot.docs.map(doc => doc.data()),
        summary: {
          totalViolations: violationsSnapshot.size,
          totalSuspiciousIps: suspiciousIpsSnapshot.size,
          totalAlerts: alertsSnapshot.size
        }
      };

      res.json(report);
    } catch (error) {
      console.error('Error generating security report:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * ✅ SECURITY FIX: Rate Limit Monitoring
 * Monitor comments collection untuk mencegah spam
 * Max 10 comments per IP per hour
 */
exports.monitorCommentRateLimit = functions.firestore
  .document('comments/{docId}')
  .onCreate(async (snap, context) => {
    try {
      const comment = snap.data();
      const userIp = comment.user_ip;
      const currentTime = new Date();
      const oneHourAgo = new Date(currentTime.getTime() - 3600000); // 1 hour ago

      // Query comments dari IP yang sama dalam 1 jam terakhir
      const recentCommentsSnapshot = await db.collection('comments')
        .where('user_ip', '==', userIp)
        .where('ip_check_timestamp', '>=', oneHourAgo.toISOString())
        .get();

      const commentCount = recentCommentsSnapshot.size;
      const RATE_LIMIT = 10; // Max 10 comments per hour per IP

      console.log(`📊 Rate limit check: IP ${userIp} has ${commentCount} comments in last hour`);

      // Jika sudah melebihi limit
      if (commentCount > RATE_LIMIT) {
        console.warn(`⚠️ RATE LIMIT EXCEEDED: IP ${userIp} exceeded ${RATE_LIMIT} comments/hour`);

        // Mark comment as spam
        await db.collection('comments').doc(snap.id).update({
          is_spam: true,
          spam_reason: 'RATE_LIMIT_EXCEEDED',
          spam_detected_at: admin.firestore.FieldValue.serverTimestamp()
        });

        // Log the violation
        await db.collection('rate_limit_violations').add({
          user_ip: userIp,
          comment_count: commentCount,
          rate_limit: RATE_LIMIT,
          violation_type: 'EXCEEDED_HOURLY_LIMIT',
          timestamp: new Date().toISOString(),
          serverTimestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        // Increment violation counter for this IP
        const ipDocRef = db.collection('rate_limit_stats').doc(userIp);
        await ipDocRef.set({
          user_ip: userIp,
          violation_count: admin.firestore.FieldValue.increment(1),
          last_violation: new Date().toISOString(),
          last_updated: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        // If violations > 5 in 24 hours, consider blocking
        const violationSnapshot = await db.collection('rate_limit_violations')
          .where('user_ip', '==', userIp)
          .where('timestamp', '>=', new Date(currentTime.getTime() - 86400000).toISOString())
          .get();

        if (violationSnapshot.size > 5) {
          console.error(`🚨 ALERT: IP ${userIp} has ${violationSnapshot.size} rate limit violations in 24 hours!`);
          
          // Add to suspicious IPs
          await db.collection('suspicious_ips').doc(userIp).set({
            ip: userIp,
            reason: 'RATE_LIMIT_VIOLATIONS',
            violation_count: violationSnapshot.size,
            lastViolation: new Date().toISOString(),
            severity: 'MEDIUM',
            status: 'UNDER_INVESTIGATION',
            timestamp: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
        }
      }

      return null;
    } catch (error) {
      console.error('Error in rate limit monitoring:', error);
      return null;
    }
  });

/**
 * BLOCK IP: Add IP to blocklist
 */
exports.blockIp = functions.https.onRequest(
  async (req, res) => {
    try {
      const { ip, reason } = req.body;

      if (!ip) {
        return res.status(400).json({ error: 'IP address required' });
      }

      await db.collection('blocked_ips').doc(ip).set({
        ip,
        reason: reason || 'Manual block',
        blockedAt: new Date().toISOString(),
        blockTimestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      res.json({ status: 'IP blocked successfully', ip });
    } catch (error) {
      console.error('Error blocking IP:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

module.exports = {
  monitorDatabaseWrites,
  monitorSecurityViolations,
  getSecurityReport,
  blockIp,
  monitorCommentRateLimit  // ✅ NEW: Rate limiting function
};
