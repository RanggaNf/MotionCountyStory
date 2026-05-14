#!/usr/bin/env node

/**
 * Firestore Backup Script
 * Backs up all Firestore data to local JSON files
 * Can be run manually or scheduled (e.g., every 5 hours)
 * 
 * Usage:
 *   node scripts/backup.js                    # One-time backup
 *   node scripts/backup.js --schedule         # Start scheduler (every 5 hours)
 *   node scripts/backup.js --schedule --interval 3600000  # Custom interval (ms)
 */

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Load .env file if it exists
try {
    require('dotenv').config();
} catch (e) {
    // dotenv not installed, will try using environment variables or service account file
}

// Initialize Firebase Admin SDK
// Priority: 1) .env variables, 2) serviceAccountKey.json file, 3) environment variables
let serviceAccount;

// Try to build service account from environment variables (.env)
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
    // Fall back to serviceAccountKey.json file
    const serviceAccountPath = path.join(__dirname, 'serviceAccountKey.json');
    
    if (!fs.existsSync(serviceAccountPath)) {
        console.error('❌ ERROR: No credentials found!');
        console.error('   Option 1: Create .env file with FIREBASE_PRIVATE_KEY and other variables');
        console.error('   Option 2: Download serviceAccountKey.json from Firebase Console:');
        console.error('      1. Go to https://console.firebase.google.com');
        console.error('      2. Project Settings > Service Accounts > Generate New Private Key');
        console.error('      3. Save as scripts/serviceAccountKey.json');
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

// ===== CONFIGURATION =====
const BACKUP_DIR = './backups';
// SEMUA collection di Firestore akan di-backup otomatis
const COLLECTIONS = [
    'chapters',
    'segments',
    'comments',
    'donations',
    'admin_login_logs',
    'visitor_ips',
    'visitor_cookies',
    'security_visitor_logs',
    'chapter_views'  // View count tracking per chapter
];
const BACKUP_INTERVAL = 5 * 60 * 60 * 1000; // 5 hours in milliseconds

// Create backups directory if doesn't exist
if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    console.log(`📁 Created backup directory: ${BACKUP_DIR}`);
}

/**
 * Format timestamp for backup filename
 * @returns {string} Formatted timestamp (YYYY-MM-DD_HH-mm-ss)
 */
function getTimestamp() {
    const now = new Date();
    return now.toISOString().replace(/[:.]/g, '-').split('T').join('_').split('Z')[0];
}

/**
 * Backup a single collection
 * @param {string} collectionName - Name of collection to backup
 * @returns {Promise<object>} Backed up data
 */
async function backupCollection(collectionName) {
    try {
        console.log(`⏳ Backing up collection: ${collectionName}...`);
        
        const snapshot = await db.collection(collectionName).get();
        const data = [];
        
        snapshot.forEach(doc => {
            data.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        console.log(`   ✓ Found ${data.length} documents in ${collectionName}`);
        return {
            collectionName,
            count: data.length,
            data
        };
    } catch (error) {
        console.error(`❌ Error backing up ${collectionName}:`, error.message);
        return {
            collectionName,
            count: 0,
            data: [],
            error: error.message
        };
    }
}

/**
 * Backup chapter_views collection with nested viewers subcollection
 * @returns {Promise<object>} Backed up data
 */
async function backupChapterViews() {
    try {
        console.log(`⏳ Backing up collection: chapter_views with nested viewers...`);
        
        const chapterViewsSnapshot = await db.collection('chapter_views').get();
        const data = [];
        
        for (const chapterDoc of chapterViewsSnapshot.docs) {
            const viewersSnapshot = await chapterDoc.ref.collection('viewers').get();
            const viewers = [];
            
            viewersSnapshot.forEach(viewerDoc => {
                viewers.push({
                    id: viewerDoc.id,
                    ...viewerDoc.data()
                });
            });
            
            data.push({
                id: chapterDoc.id,
                ...chapterDoc.data(),
                viewers: viewers
            });
        }
        
        console.log(`   ✓ Found ${data.length} chapters with ${data.reduce((sum, ch) => sum + ch.viewers.length, 0)} viewers`);
        return {
            collectionName: 'chapter_views',
            count: data.length,
            data
        };
    } catch (error) {
        console.error(`❌ Error backing up chapter_views:`, error.message);
        return {
            collectionName: 'chapter_views',
            count: 0,
            data: [],
            error: error.message
        };
    }
}

/**
 * Perform full backup of all collections
 * @returns {Promise<void>}
 */
async function performBackup() {
    const startTime = Date.now();
    const timestamp = getTimestamp();
    const backupDir = path.join(BACKUP_DIR, `backup_${timestamp}`);
    
    console.log('\n' + '='.repeat(60));
    console.log(`🔄 Starting Firestore Backup at ${new Date().toLocaleString('id-ID')}`);
    console.log('='.repeat(60));
    
    try {
        // Create timestamp directory
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }
        
        const backupData = {};
        let totalDocs = 0;
        
        // Backup each collection
        for (const collection of COLLECTIONS) {
            let result;
            
            // Special handling for chapter_views (has nested viewers subcollection)
            if (collection === 'chapter_views') {
                result = await backupChapterViews();
            } else {
                result = await backupCollection(collection);
            }
            
            backupData[collection] = result;
            totalDocs += result.count;
        }
        
        // Save backup to file
        const backupFile = path.join(backupDir, 'firestore-backup.json');
        fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2));
        console.log(`\n💾 Backup saved to: ${backupFile}`);
        
        // Create metadata file
        const metadataFile = path.join(backupDir, 'metadata.json');
        const metadata = {
            timestamp: new Date().toISOString(),
            totalDocuments: totalDocs,
            totalCollections: COLLECTIONS.length,
            collectionsBackedUp: COLLECTIONS,
            status: 'success'
        };
        fs.writeFileSync(metadataFile, JSON.stringify(metadata, null, 2));
        
        // Calculate time taken
        const timeTaken = ((Date.now() - startTime) / 1000).toFixed(2);
        
        console.log('\n' + '='.repeat(60));
        console.log(`✅ Backup completed successfully!`);
        console.log(`   📊 Total documents backed up: ${totalDocs}`);
        console.log(`   ⏱️  Time taken: ${timeTaken} seconds`);
        console.log(`   📁 Backup location: ${backupDir}`);
        console.log('='.repeat(60) + '\n');
        
        // Clean old backups (keep only last 10)
        cleanOldBackups(10);
        
    } catch (error) {
        console.error('❌ Backup failed:', error);
        
        // Create error file
        const errorFile = path.join(BACKUP_DIR, `error_${timestamp}.json`);
        fs.writeFileSync(errorFile, JSON.stringify({
            timestamp: new Date().toISOString(),
            error: error.message,
            stack: error.stack
        }, null, 2));
    }
}

/**
 * Clean old backups, keeping only the specified number
 * @param {number} keepCount - Number of recent backups to keep
 */
function cleanOldBackups(keepCount = 10) {
    try {
        const backups = fs.readdirSync(BACKUP_DIR)
            .filter(f => f.startsWith('backup_'))
            .sort()
            .reverse();
        
        if (backups.length > keepCount) {
            const toDelete = backups.slice(keepCount);
            toDelete.forEach(backup => {
                const backupPath = path.join(BACKUP_DIR, backup);
                fs.rmSync(backupPath, { recursive: true });
                console.log(`🗑️  Deleted old backup: ${backup}`);
            });
        }
    } catch (error) {
        console.error('⚠️  Could not clean old backups:', error.message);
    }
}

/**
 * Start scheduler for automatic backups
 * @param {number} interval - Interval in milliseconds
 */
function startScheduler(interval = BACKUP_INTERVAL) {
    console.log(`⏲️  Backup scheduler started!`);
    console.log(`   📅 Interval: Every ${(interval / 1000 / 60 / 60).toFixed(1)} hours`);
    console.log(`   ⏰ Next backup at: ${new Date(Date.now() + interval).toLocaleString('id-ID')}\n`);
    
    // Perform initial backup
    performBackup();
    
    // Schedule regular backups
    setInterval(() => {
        performBackup();
    }, interval);
    
    // Keep process running
    process.on('SIGINT', () => {
        console.log('\n⛔ Scheduler stopped by user');
        process.exit(0);
    });
}

/**
 * Restore backup from file
 * @param {string} backupPath - Path to backup directory or file
 * @returns {Promise<void>}
 */
async function restoreBackup(backupPath) {
    try {
        console.log(`\n⏳ Restoring from backup: ${backupPath}...`);
        
        let backupFile = backupPath;
        
        // If directory path, look for firestore-backup.json
        if (fs.statSync(backupPath).isDirectory()) {
            backupFile = path.join(backupPath, 'firestore-backup.json');
        }
        
        if (!fs.existsSync(backupFile)) {
            throw new Error(`Backup file not found: ${backupFile}`);
        }
        
        const backupData = JSON.parse(fs.readFileSync(backupFile, 'utf-8'));
        
        let restoredDocs = 0;
        
        // Restore each collection
        for (const [collectionName, collectionData] of Object.entries(backupData)) {
            if (collectionData.data && Array.isArray(collectionData.data)) {
                console.log(`⏳ Restoring ${collectionName}...`);
                
                const batch = db.batch();
                let batchSize = 0;
                
                for (const doc of collectionData.data) {
                    const { id, ...docData } = doc;
                    const docRef = db.collection(collectionName).doc(id);
                    batch.set(docRef, docData, { merge: true });
                    batchSize++;
                    restoredDocs++;
                    
                    // Firebase has 500 doc limit per batch
                    if (batchSize === 500) {
                        await batch.commit();
                        console.log(`   ✓ Committed 500 documents`);
                        batchSize = 0;
                    }
                }
                
                if (batchSize > 0) {
                    await batch.commit();
                    console.log(`   ✓ Restored ${collectionData.data.length} documents`);
                }
            }
        }
        
        console.log(`\n✅ Restore completed! ${restoredDocs} documents restored.`);
        
    } catch (error) {
        console.error('❌ Restore failed:', error.message);
        process.exit(1);
    }
}

// ===== MAIN =====
const args = process.argv.slice(2);
const isScheduler = args.includes('--schedule');
const isRestore = args.includes('--restore');
const customInterval = args.find(arg => !arg.startsWith('--'));
let interval = BACKUP_INTERVAL;

// Parse custom interval if provided
if (isScheduler && !isRestore) {
    const intervalIndex = args.indexOf('--interval');
    if (intervalIndex !== -1 && args[intervalIndex + 1]) {
        interval = parseInt(args[intervalIndex + 1]);
        console.log(`📝 Custom interval: ${interval}ms`);
    }
}

if (isRestore) {
    // Restore mode
    const restorePath = customInterval || './backups';
    restoreBackup(restorePath).then(() => process.exit(0));
} else if (isScheduler) {
    // Scheduler mode
    startScheduler(interval);
} else {
    // One-time backup
    performBackup().then(() => process.exit(0));
}
