#!/usr/bin/env node

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Initialize Firebase Admin
const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "https://motioncountystory-default-rtdb.firebaseio.com"
});

const db = admin.firestore();

async function restoreFromBackup(backupPath) {
    try {
        console.log(`📂 Reading backup from: ${backupPath}`);
        const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
        
        let totalDocs = 0;
        
        for (const [collectionName, collectionData] of Object.entries(backupData)) {
            if (collectionData.data && Array.isArray(collectionData.data)) {
                console.log(`\n📦 Restoring collection: ${collectionName} (${collectionData.data.length} documents)`);
                
                for (const doc of collectionData.data) {
                    const docId = doc.id;
                    const dataToRestore = { ...doc };
                    delete dataToRestore.id; // Remove id field
                    
                    try {
                        await db.collection(collectionName).doc(docId).set(dataToRestore);
                        totalDocs++;
                        console.log(`  ✅ Restored: ${collectionName}/${docId}`);
                    } catch (error) {
                        console.error(`  ❌ Error restoring ${collectionName}/${docId}:`, error.message);
                    }
                }
            }
        }
        
        console.log(`\n✅ Restoration complete! Total documents restored: ${totalDocs}`);
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Error restoring from backup:', error.message);
        process.exit(1);
    }
}

// Get backup path from command line or use latest
let backupPath = process.argv[2];

if (!backupPath) {
    const backupDir = path.join(__dirname, '../backups');
    const backups = fs.readdirSync(backupDir)
        .filter(f => fs.statSync(path.join(backupDir, f)).isDirectory())
        .sort()
        .reverse();
    
    if (backups.length === 0) {
        console.error('❌ No backup files found!');
        process.exit(1);
    }
    
    backupPath = path.join(backupDir, backups[0], 'firestore-backup.json');
}

console.log('🔄 Firestore Restoration Tool\n');
console.log(`📁 Backup file: ${backupPath}\n`);

restoreFromBackup(backupPath);
