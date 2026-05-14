#!/usr/bin/env node

/**
 * Fast Spam Cleanup Script
 * Strategy: Backup clean comments → Delete collection → Restore clean comments
 * 
 * Usage:
 *   npm run cleanup:spam -- 2025-11-19 19:46 7
 * 
 * Steps:
 * 1. Backup all comments BEFORE cutoff time
 * 2. Delete entire comments collection
 * 3. Restore clean comments from backup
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

/**
 * Step 1: Backup clean comments (sebelum cutoff time)
 */
async function backupCleanComments(cutoffDate, backupDir = './backups') {
    console.log('\n' + '='.repeat(60));
    console.log('📤 STEP 1: Backing up clean comments...');
    console.log('='.repeat(60));

    try {
        // Create backup directory jika tidak ada
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }

        // Query semua comments SEBELUM cutoff time
        const commentsRef = db.collection('comments');
        const q = commentsRef.where('timestamp', '<', cutoffDate);
        const snapshot = await q.get();

        if (snapshot.size === 0) {
            console.log('⚠️  No clean comments found before cutoff time');
            return { cleanComments: [], backupFile: null };
        }

        // Extract comments
        const cleanComments = [];
        snapshot.forEach(doc => {
            cleanComments.push({
                id: doc.id,
                ...doc.data()
            });
        });

        // Save ke file
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupFile = path.join(backupDir, `clean-comments-backup-${timestamp}.json`);
        
        fs.writeFileSync(backupFile, JSON.stringify({
            timestamp: new Date().toISOString(),
            count: cleanComments.length,
            cutoffTime: cutoffDate.toISOString(),
            comments: cleanComments
        }, null, 2));

        console.log(`✅ Backed up ${cleanComments.length} clean comments`);
        console.log(`   File: ${backupFile}`);
        return { cleanComments, backupFile };

    } catch (error) {
        console.error('❌ Error backing up comments:', error.message);
        throw error;
    }
}

/**
 * Step 2: Delete entire comments collection
 */
async function deleteCommentsCollection() {
    console.log('\n' + '='.repeat(60));
    console.log('🗑️  STEP 2: Deleting comments collection...');
    console.log('='.repeat(60));

    try {
        const commentsRef = db.collection('comments');
        let deletedCount = 0;
        let batch = 0;

        while (true) {
            batch++;
            console.log(`📦 Batch ${batch}: Querying documents to delete...`);

            // Query 100 documents at a time (Firestore batch limit)
            const q = commentsRef.limit(100);
            const snapshot = await q.get();

            if (snapshot.size === 0) {
                console.log('✅ Collection completely deleted\n');
                break;
            }

            console.log(`  Found ${snapshot.size} documents in this batch`);

            // Delete batch
            let deleteBatch = db.batch();

            for (const doc of snapshot.docs) {
                deleteBatch.delete(doc.ref);
                deletedCount++;
            }

            await deleteBatch.commit();
            console.log(`  ✓ Batch ${batch} committed (${snapshot.size} deleted, Total: ${deletedCount})\n`);

            // Wait 2 seconds between batches
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        console.log(`✅ Successfully deleted ${deletedCount} spam comments!`);
        return deletedCount;

    } catch (error) {
        console.error('❌ Error deleting comments collection:', error.message);
        throw error;
    }
}

/**
 * Step 3: Restore clean comments from backup
 */
async function restoreCleanComments(cleanComments) {
    console.log('\n' + '='.repeat(60));
    console.log('📥 STEP 3: Restoring clean comments...');
    console.log('='.repeat(60));

    try {
        if (cleanComments.length === 0) {
            console.log('⚠️  No comments to restore');
            return 0;
        }

        let restoredCount = 0;
        let batch = 0;

        // Restore dalam batches
        for (let i = 0; i < cleanComments.length; i += 100) {
            batch++;
            const batchComments = cleanComments.slice(i, i + 100);
            
            console.log(`📦 Batch ${batch}: Restoring ${batchComments.length} comments...`);

            let restoreBatch = db.batch();

            for (const comment of batchComments) {
                const docRef = db.collection('comments').doc(comment.id);
                const { id, ...data } = comment; // Remove id field
                restoreBatch.set(docRef, data);
                restoredCount++;
            }

            await restoreBatch.commit();
            console.log(`  ✓ Batch ${batch} committed (${batchComments.length} restored, Total: ${restoredCount})\n`);

            // Wait 2 seconds between batches
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        console.log(`✅ Successfully restored ${restoredCount} clean comments!`);
        return restoredCount;

    } catch (error) {
        console.error('❌ Error restoring comments:', error.message);
        throw error;
    }
}

/**
 * Main cleanup process
 */
async function cleanupSpamComments(dateString, timeString, timezoneOffset = 7) {
    const startTime = Date.now();

    try {
        // Parse tanggal dan waktu
        const [year, month, day] = dateString.split('-').map(Number);
        const [hours, minutes] = timeString.split(':').map(Number);

        // Create UTC date
        const cutoffDate = new Date(Date.UTC(year, month - 1, day, hours - timezoneOffset, minutes, 0, 0));

        console.log('\n' + '='.repeat(60));
        console.log('⚡ FAST SPAM CLEANUP PROCESS');
        console.log('='.repeat(60));
        console.log(`Cutoff Time: ${cutoffDate.toISOString()}`);
        console.log(`(Input: ${dateString} ${timeString} UTC+${timezoneOffset})`);

        // Step 1: Backup clean comments
        const { cleanComments, backupFile } = await backupCleanComments(cutoffDate);

        // Step 2: Delete collection
        const deletedCount = await deleteCommentsCollection();

        // Step 3: Restore clean comments
        const restoredCount = await restoreCleanComments(cleanComments);

        // Summary
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log('\n' + '='.repeat(60));
        console.log('✅ CLEANUP COMPLETE!');
        console.log('='.repeat(60));
        console.log(`Duration: ${duration} seconds`);
        console.log(`Backed up: ${cleanComments.length} comments`);
        console.log(`Deleted: ${deletedCount} spam comments`);
        console.log(`Restored: ${restoredCount} clean comments`);
        if (backupFile) {
            console.log(`Backup file: ${backupFile}`);
        }
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('\n❌ CLEANUP FAILED:', error.message);
        process.exit(1);
    } finally {
        await admin.app().delete();
        process.exit(0);
    }
}

// Get arguments
const args = process.argv.slice(2);

if (args.length < 2) {
    console.log('❌ Usage: npm run cleanup:spam -- <date> <time> [timezone]');
    console.log('   Example: npm run cleanup:spam -- 2025-11-19 19:46 7');
    console.log('\nFormat:');
    console.log('   Date: YYYY-MM-DD');
    console.log('   Time: HH:mm (24-hour format)');
    console.log('   Timezone: UTC offset (default: 7)\n');
    console.log('Strategy:');
    console.log('   1. Backup all comments BEFORE cutoff time');
    console.log('   2. Delete entire comments collection (removes all spam)');
    console.log('   3. Restore clean comments from backup\n');
    process.exit(1);
}

const dateString = args[0];
const timeString = args[1];
const timezoneOffset = args[2] ? parseInt(args[2]) : 7;

cleanupSpamComments(dateString, timeString, timezoneOffset);
