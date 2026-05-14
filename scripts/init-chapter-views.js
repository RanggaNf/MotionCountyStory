#!/usr/bin/env node

/**
 * Initialize chapter_views collection dengan view data
 * Script ini:
 * 1. Membaca semua chapters dari Firestore
 * 2. Untuk setiap chapter, create viewers subcollection dengan data
 * 3. Restore previous view counts sebagai migrated viewers
 * 
 * Usage:
 *   node scripts/init-chapter-views.js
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
    databaseURL: 'https://motioncountystory-default-rtdb.asia-southeast1.firebasedatabase.app'
});

const db = admin.firestore();

// View data dari sebelumnya (RTDB)
const viewsData = [
    { chapterId: 'hCPCPNivGNzG7uP55f7L', chapterName: 'Chapter 1', views: 965 },
    { chapterId: 'tWpVhweQRfmVhFZPXIFJ', chapterName: 'Chapter 2', views: 912 },
    { chapterId: 'w9uNpIY8GnMR7ESWrvSp', chapterName: 'Chapter 3', views: 316 },
    { chapterId: '2ORC2ruqsiKhndQrihqt', chapterName: 'Chapter 4', views: 312 }
];

async function initChapterViews() {
    try {
        console.log('🚀 Initializing chapter_views collection...\n');

        for (const data of viewsData) {
            console.log(`📖 Processing ${data.chapterName} (${data.chapterId}): ${data.views} views`);
            
            try {
                // STEP 1: Create root document untuk chapter (jika belum ada)
                const chapterRef = db.collection('chapter_views').doc(data.chapterId);
                await chapterRef.set({
                    createdAt: new Date().toISOString(),
                    chapterId: data.chapterId
                }, { merge: true });

                // STEP 2: Create viewer entries
                let batchSize = 0;
                let batch = db.batch();

                for (let i = 1; i <= data.views; i++) {
                    // Format: migrated_{number}_{timestamp}
                    const viewerId = `migrated_${String(i).padStart(6, '0')}_${Date.now()}`;
                    const viewerRef = chapterRef.collection('viewers').doc(viewerId);
                    
                    batch.set(viewerRef, {
                        timestamp: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
                        viewerId: viewerId,
                        type: 'migrated'
                    });
                    
                    batchSize++;

                    // Commit batch setiap 500 entries (Firebase limit)
                    if (batchSize === 500) {
                        await batch.commit();
                        console.log(`  ✓ Batch committed (${i}/${data.views})`);
                        
                        // Wait 1 second before next batch to avoid quota exceeded
                        await new Promise(resolve => setTimeout(resolve, 1000));
                        
                        batch = db.batch(); // Create new batch after commit
                        batchSize = 0;
                    }
                }

                // Commit remaining entries
                if (batchSize > 0) {
                    await batch.commit();
                }

                // STEP 3: Verify count
                const viewersSnapshot = await chapterRef.collection('viewers').get();
                console.log(`✅ ${data.chapterName}: ${viewersSnapshot.size} viewers created\n`);

            } catch (chapterError) {
                console.error(`❌ Error processing ${data.chapterName}:`, chapterError.message);
                // Continue dengan chapter berikutnya
            }

            // Wait 2 seconds antara chapters
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        console.log('✅ Initialization complete!');
        console.log('💡 Next: Run "npm run backup" to verify chapter_views is backed up\n');
        
    } catch (error) {
        console.error('❌ Initialization error:', error);
    } finally {
        await admin.app().delete();
        process.exit(0);
    }
}

initChapterViews();
