#!/usr/bin/env node

/**
 * Block Spam IPs Script
 * Menambahkan IP dari spam comments ke blocked_ips collection
 * Usage: npm run block:spam-ips -- <cutoff_timestamp>
 * Example: npm run block:spam-ips -- 2025-11-19 19:46
 */

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Initialize Firebase
const serviceAccountPath = path.join(__dirname, 'serviceAccountKey.json');
if (!fs.existsSync(serviceAccountPath)) {
  console.error('❌ serviceAccountKey.json not found at', serviceAccountPath);
  process.exit(1);
}

const serviceAccount = require(serviceAccountPath);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: 'https://motioncountystory-default-rtdb.asia-southeast1.firebasedatabase.app'
});

const db = admin.firestore();

// Parse arguments
const args = process.argv.slice(2);
let cutoffTimestamp;

if (args.length === 2) {
  // Format: YYYY-MM-DD HH:mm
  const [date, time] = args;
  cutoffTimestamp = new Date(`${date}T${time}:00.000Z`);
} else {
  console.error('❌ Usage: npm run block:spam-ips -- <YYYY-MM-DD> <HH:mm>');
  console.error('Example: npm run block:spam-ips -- 2025-11-19 19:46');
  process.exit(1);
}

console.log(`📅 Cutoff timestamp: ${cutoffTimestamp.toISOString()}`);

async function blockSpamIPs() {
  try {
    console.log('🔍 Querying spam comments...');
    
    // Query comments created after cutoff timestamp
    const snapshot = await db
      .collection('comments')
      .where('createdAt', '>', cutoffTimestamp.toISOString())
      .select('user_ip') // Only get user_ip field
      .get();

    console.log(`📊 Found ${snapshot.size} comments to analyze`);

    if (snapshot.size === 0) {
      console.log('✅ No comments found after cutoff timestamp');
      process.exit(0);
    }

    // Extract unique IPs
    const uniqueIPs = new Set();
    const ipCommentCount = new Map();

    snapshot.forEach(doc => {
      const ip = doc.data().user_ip;
      if (ip) {
        uniqueIPs.add(ip);
        ipCommentCount.set(ip, (ipCommentCount.get(ip) || 0) + 1);
      }
    });

    console.log(`🎯 Found ${uniqueIPs.size} unique IPs`);

    // Sort by comment count (most spam first)
    const sortedIPs = Array.from(uniqueIPs).sort(
      (a, b) => (ipCommentCount.get(b) || 0) - (ipCommentCount.get(a) || 0)
    );

    // Display top spam IPs
    console.log('\n📋 Top Spam IPs:');
    sortedIPs.slice(0, 20).forEach((ip, idx) => {
      const count = ipCommentCount.get(ip);
      console.log(`  ${idx + 1}. ${ip} - ${count} comments`);
    });

    // Ask user confirmation before blocking
    console.log(`\n⚠️  About to add ${uniqueIPs.size} IPs to blocked_ips collection`);
    console.log('Press Ctrl+C to cancel, or wait 3 seconds to continue...\n');

    await new Promise(resolve => setTimeout(resolve, 3000));

    // Add IPs to blocked_ips collection
    let blockedCount = 0;
    const batch = db.batch();
    let batchSize = 0;
    const batchLimit = 500; // Firestore batch write limit

    console.log('\n⏳ Blocking IPs...');

    for (const ip of sortedIPs) {
      const docRef = db.collection('blocked_ips').doc(ip);
      
      batch.set(docRef, {
        ip: ip,
        blockedAt: admin.firestore.FieldValue.serverTimestamp(),
        reason: 'spam_comments',
        commentCount: ipCommentCount.get(ip),
        cutoffDate: cutoffTimestamp.toISOString()
      }, { merge: true });

      batchSize++;
      blockedCount++;

      // Commit batch when limit reached
      if (batchSize === batchLimit) {
        await batch.commit();
        console.log(`  ✅ Batch committed: ${blockedCount}/${uniqueIPs.size} IPs blocked`);
        
        // Reset batch and wait to avoid quota issues
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    // Commit remaining documents
    if (batchSize > 0) {
      await batch.commit();
      console.log(`  ✅ Final batch committed: ${blockedCount}/${uniqueIPs.size} IPs blocked`);
    }

    console.log(`\n✅ Successfully blocked ${blockedCount} IPs!`);
    console.log('\n📝 Next steps:');
    console.log('1. Deploy firestore rules: firebase deploy --only firestore:rules');
    console.log('2. Delete spam comments: npm run delete:spam-comments -- <date> <time>');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error blocking IPs:', error.message);
    process.exit(1);
  }
}

blockSpamIPs();
