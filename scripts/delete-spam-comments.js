#!/usr/bin/env node

/**
 * Delete spam comments script
 * Menghapus comments yang masuk setelah waktu tertentu
 * 
 * Usage:
 *   node scripts/delete-spam-comments.js 2025-11-19 19:46
 */

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Load .env file if it exists
try {
    require('dotenv').config();
} catch (e) {
    // dotenv not installed
}

// Initialize Firebase Admin
let serviceAccount;

if (process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_PROJECT_ID) {
    console.log('📝 Loading credentials from .env file...');
    serviceAccount = {
        type: 'service_account',
        project_id: process.env.FIREBASE_PROJECT_ID,
        private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
        private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        client_email: process.env.FIREBASE_CLIENT_EMAIL,
        client_id: process.env.FIREBASE_CLIENT_ID,
        auth_uri: process.env.FIREBASE_AUTH_URI,
        token_uri: process.env.FIREBASE_TOKEN_URI,
        auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
        client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
        universe_domain: process.env.FIREBASE_UNIVERSE_DOMAIN
    };
} else {
    const serviceAccountPath = path.resolve('./scripts/serviceAccountKey.json');
    if (!fs.existsSync(serviceAccountPath)) {
        console.error('❌ No credentials found');
        process.exit(1);
    }
    console.log('📝 Loading credentials from serviceAccountKey.json...');
    serviceAccount = require(serviceAccountPath);
}

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id
});

const db = admin.firestore();

async function deleteSpamComments(dateString, timeString, timezoneOffset = 7) {
    try {
        // Parse tanggal dan waktu
        // Format: YYYY-MM-DD HH:mm
        const [year, month, day] = dateString.split('-').map(Number);
        const [hours, minutes] = timeString.split(':').map(Number);
        
        // Create UTC date by adjusting for timezone offset
        // If you're in UTC+7, subtract 7 hours to get UTC equivalent
        const cutoffDate = new Date(Date.UTC(year, month - 1, day, hours - timezoneOffset, minutes, 0, 0));
        const cutoffISO = cutoffDate.toISOString();
        
        console.log('\n' + '='.repeat(60));
        console.log(`🗑️  Deleting spam comments after: ${cutoffISO}`);
        console.log(`   (Input: ${dateString} ${timeString} UTC+${timezoneOffset})`);
        console.log('='.repeat(60) + '\n');

        const commentsRef = db.collection('comments');
        
        // Delete dalam loop - query 100 documents at a time
        let totalDeleted = 0;
        let batch = 0;

        while (true) {
            batch++;
            console.log(`📦 Batch ${batch}: Querying for spam comments...`);
            
            // ✅ NEW: Query by timestamp (server-side timestamp, not createdAt)
            // This is more reliable than createdAt string which is locale-dependent
            const q = commentsRef.where('timestamp', '>', new Date(cutoffISO)).limit(10);
            const snapshot = await q.get();
            
            if (snapshot.size === 0) {
                console.log('✅ No more spam comments found\n');
                break;
            }

            console.log(`  Found ${snapshot.size} comments in this batch`);

            // Delete batch
            let deleteBatch = db.batch();
            let deleteSize = 0;

            for (const doc of snapshot.docs) {
                deleteBatch.delete(doc.ref);
                deleteSize++;
                totalDeleted++;
            }

            await deleteBatch.commit();
            console.log(`  ✓ Batch ${batch} committed (${deleteSize} deleted, Total: ${totalDeleted})\n`);
            
            // Wait 5 seconds antara batch untuk avoid quota
            await new Promise(resolve => setTimeout(resolve, 5000));
        }

        console.log('='.repeat(60));
        console.log(`✅ Successfully deleted ${totalDeleted} spam comments!`);
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('❌ Error deleting comments:', error.message);
        process.exit(1);
    } finally {
        await admin.app().delete();
        process.exit(0);
    }
}

// Get arguments
const args = process.argv.slice(2);

if (args.length < 2) {
    console.log('❌ Usage: node scripts/delete-spam-comments.js <date> <time> [timezone]');
    console.log('   Example: node scripts/delete-spam-comments.js 2025-11-19 19:46 7');
    console.log('\nFormat:');
    console.log('   Date: YYYY-MM-DD');
    console.log('   Time: HH:mm (24-hour format)');
    console.log('   Timezone: UTC offset (default: 7)\n');
    process.exit(1);
}

const dateString = args[0]; // 2025-11-19
const timeString = args[1]; // 19:46
const timezoneOffset = args[2] ? parseInt(args[2]) : 7; // default UTC+7

deleteSpamComments(dateString, timeString, timezoneOffset);
