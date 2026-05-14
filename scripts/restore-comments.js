#!/usr/bin/env node

/**
 * Restore Clean Comments from Backup
 * Usage: npm run restore:comments -- <backup-file>
 * Example: npm run restore:comments -- ./backups/clean-comments-backup-2025-11-20T10-37-52-712Z.json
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

async function restoreCommentsFromBackup(backupFilePath) {
    const startTime = Date.now();

    try {
        console.log('\n' + '='.repeat(60));
        console.log('📥 RESTORING CLEAN COMMENTS FROM BACKUP');
        console.log('='.repeat(60));

        // Read backup file
        if (!fs.existsSync(backupFilePath)) {
            console.error(`❌ Backup file not found: ${backupFilePath}`);
            process.exit(1);
        }

        const backupData = JSON.parse(fs.readFileSync(backupFilePath, 'utf8'));
        const { comments, count, cutoffTime, timestamp: backupTime } = backupData;

        console.log(`\n📋 Backup Info:`);
        console.log(`   Created: ${backupTime}`);
        console.log(`   Cutoff Time: ${cutoffTime}`);
        console.log(`   Comments to restore: ${count}`);

        if (!comments || comments.length === 0) {
            console.log('\n⚠️  No comments to restore');
            process.exit(0);
        }

        // Restore comments in batches
        let restoredCount = 0;
        let batch = 0;

        for (let i = 0; i < comments.length; i += 100) {
            batch++;
            const batchComments = comments.slice(i, i + 100);
            
            console.log(`\n📦 Batch ${batch}: Restoring ${batchComments.length} comments...`);

            let restoreBatch = db.batch();

            for (const comment of batchComments) {
                const docRef = db.collection('comments').doc(comment.id);
                const { id, ...data } = comment; // Remove id field
                restoreBatch.set(docRef, data);
                restoredCount++;
            }

            await restoreBatch.commit();
            console.log(`  ✓ Batch ${batch} committed (${batchComments.length} restored, Total: ${restoredCount})`);

            // Wait 2 seconds between batches to avoid quota issues
            if (i + 100 < comments.length) {
                console.log('  ⏳ Waiting 2 seconds before next batch...');
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }

        // Summary
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log('\n' + '='.repeat(60));
        console.log('✅ RESTORE COMPLETE!');
        console.log('='.repeat(60));
        console.log(`Duration: ${duration} seconds`);
        console.log(`Restored: ${restoredCount} clean comments`);
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('\n❌ RESTORE FAILED:', error.message);
        process.exit(1);
    } finally {
        await admin.app().delete();
        process.exit(0);
    }
}

// Get arguments
const args = process.argv.slice(2);

if (args.length < 1) {
    console.log('\n❌ Usage: npm run restore:comments -- <backup-file>');
    console.log('   Example: npm run restore:comments -- ./backups/clean-comments-backup-2025-11-20T10-37-52-712Z.json');
    console.log('\n📁 Available backups:');
    
    const backupsDir = './backups';
    if (fs.existsSync(backupsDir)) {
        const files = fs.readdirSync(backupsDir).filter(f => f.includes('clean-comments-backup'));
        if (files.length === 0) {
            console.log('   (none found)');
        } else {
            files.forEach(f => console.log(`   ${f}`));
        }
    }
    console.log();
    process.exit(1);
}

const backupFile = args[0];
restoreCommentsFromBackup(backupFile);
