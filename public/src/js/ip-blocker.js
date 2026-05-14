// public/src/js/ip-blocker.js
// IP-based rate limiting and comment filtering

import { db } from '../config/firebase-config.js';
import { collection, query, where, getDocs, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';

// Get user's public IP using ipify API (free service)
async function getUserIP() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout
        
        const response = await fetch('https://api.ipify.org?format=json', { 
            signal: controller.signal,
            mode: 'cors'
        });
        clearTimeout(timeoutId);
        
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return data.ip || 'UNKNOWN_IP';
    } catch (error) {
        console.warn('Could not fetch IP, using browser fingerprint:', error);
        // Fallback: Generate a unique identifier from browser
        const fingerprint = navigator.userAgent + navigator.language + new Date().getDate();
        const hash = Array.from(fingerprint).reduce((acc, c) => (acc << 5) - acc + c.charCodeAt(0), 0);
        return 'FINGERPRINT_' + Math.abs(hash).toString(16);
    }
}

// Check for SQL injection and malicious patterns in comment
function detectInjectionAttempt(name, message) {
    // STRICTER patterns - only truly dangerous ones
    const sqlPatterns = [
        // SQL Injection: UNION SELECT, DROP TABLE, INSERT INTO, DELETE FROM, etc
        /(\bunion\b.*\bselect\b|\bselect\b.*\bfrom\b|\bdrop\s+table\b|\binsert\s+into\b|\bupdate\s+.*\bset\b|\bdelete\s+from\b)/gi,
        // SQL Comments: -- followed by space, /* */, or ;-- 
        /(;.*--|\/\*.*\*\/|--\s)/gi,
        // XSS: <script, javascript:, event handlers
        /(<script|javascript:|onerror\s*=|onload\s*=|onclick\s*=)/gi,
        // Code Execution: eval, exec, system calls
        /(eval\(|exec\(|system\(|shell_exec\(|passthru\()/gi,
        // Template Injection: ${ or $( with actual variables
        /(\$\{[a-zA-Z_]|\$\([a-zA-Z_])/g,
        // Command Injection: backticks with commands
        /`(rm|cat|wget|curl|bash|sh|cmd)\s/gi
    ];
    
    const text = (name + ' ' + message).toLowerCase();
    
    // Check each pattern
    for (let pattern of sqlPatterns) {
        if (pattern.test(text)) {
            return {
                isInjection: true,
                pattern: pattern.toString()
            };
        }
    }
    
    return { isInjection: false };
}

// Rate limiting: Check if IP has commented too many times recently
async function checkRateLimit(ip) {
    try {
        // Get all comments for this IP (simpler approach without timestamp filter in query)
        const q = query(
            collection(db, 'comments'),
            where('user_ip', '==', ip)
        );
        
        const snapshot = await getDocs(q);
        const comments = [];
        const now = Date.now();
        const fifteenMinutesAgo = now - 15 * 60 * 1000;
        
        // Filter in JavaScript to avoid complex Firestore query
        snapshot.forEach(doc => {
            const data = doc.data();
            const timestamp = data.timestamp?.toMillis ? data.timestamp.toMillis() : 0;
            
            if (timestamp > fifteenMinutesAgo) {
                comments.push(data);
            }
        });
        
        const commentCount = comments.length;
        
        // Allow 5 comments per 15 minutes max
        if (commentCount >= 5) {
            return {
                allowed: false,
                reason: `Rate limit exceeded. Anda sudah berkomentar ${commentCount} kali dalam 15 menit terakhir. Coba lagi nanti.`,
                count: commentCount
            };
        }
        
        return { allowed: true, count: commentCount };
    } catch (error) {
        console.warn('Rate limit check failed, allowing comment:', error);
        // On error, allow the comment
        return { allowed: true, count: 0 };
    }
}

// Main validation function - called from comment-handler.js
export async function checkIPAndValidateComment(commentData) {
    try {
        // Get user's IP
        const userIP = await getUserIP();
        console.log('📍 User IP:', userIP);
        
        // Check for injection attempts
        const injectionCheck = detectInjectionAttempt(commentData.name, commentData.message);
        
        if (injectionCheck.isInjection) {
            console.warn('⚠️ Injection attempt detected in comment');
            
            // Log the injection attempt for admin review
            try {
                await addDoc(collection(db, 'comments'), {
                    name: '[FILTERED - INJECTION ATTEMPT]',
                    message: '[INJECTION ATTEMPT BLOCKED]',
                    user_ip: userIP,
                    is_injection_attempt: true,
                    injection_attempt_number: 1,
                    payload_sample: commentData.message.substring(0, 100),
                    ip_check_timestamp: new Date().toISOString(),
                    timestamp: serverTimestamp(),
                    createdAt: new Date().toLocaleDateString('id-ID', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    })
                });
            } catch (logError) {
                console.error('Could not log injection attempt:', logError);
            }
            
            return {
                allowed: false,
                message: '❌ Komentar Anda mengandung konten yang dicurigai. Silakan coba lagi dengan kalimat yang berbeda.',
                ip: userIP
            };
        }
        
        // Check rate limit
        const rateLimitCheck = await checkRateLimit(userIP);
        
        if (!rateLimitCheck.allowed) {
            console.warn('⚠️ Rate limit exceeded for IP:', userIP);
            return {
                allowed: false,
                message: rateLimitCheck.reason,
                ip: userIP
            };
        }
        
        console.log('✅ Comment validation passed for IP:', userIP);
        
        // Return validated data for submission
        return {
            allowed: true,
            ip: userIP,
            commentData: {
                ...commentData,
                is_injection_attempt: false,
                ip_check_timestamp: new Date().toISOString()
            }
        };
        
    } catch (error) {
        console.error('❌ Error during IP validation:', error);
        return {
            allowed: false,
            message: 'Terjadi kesalahan dalam memproses komentar. Silakan coba lagi.',
            ip: 'ERROR'
        };
    }
}

// Function to get all comments (for display)
export async function getCommentsByIP(ip) {
    try {
        const q = query(
            collection(db, 'comments'),
            where('user_ip', '==', ip),
            where('is_injection_attempt', '==', false)
        );
        
        const snapshot = await getDocs(q);
        const comments = [];
        snapshot.forEach(doc => {
            comments.push({ id: doc.id, ...doc.data() });
        });
        
        return comments;
    } catch (error) {
        console.error('Error fetching comments by IP:', error);
        return [];
    }
}

// Function to flag suspicious activity
export async function logSuspiciousActivity(ip, reason, details) {
    try {
        await addDoc(collection(db, 'blocked_ips'), {
            user_ip: ip,
            reason: reason,
            details: details,
            timestamp: serverTimestamp(),
            createdAt: new Date().toISOString()
        });
        console.log('🚨 Suspicious activity logged for IP:', ip);
    } catch (error) {
        console.error('Error logging suspicious activity:', error);
    }
}
