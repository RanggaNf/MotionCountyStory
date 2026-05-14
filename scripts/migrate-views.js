// Migration Script: Migrate view data dari /viewers ke /views collection
// Struktur lama: chapter_views/{chapterId}/viewers/{viewerId}
// Struktur baru: chapter_views/{chapterId}/views/{viewId}

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Initialize Firebase Admin
const serviceAccountPath = path.resolve('./scripts/serviceAccountKey.json');
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: 'https://motioncountystory-default-rtdb.asia-southeast1.firebasedatabase.app'
});

const db = admin.firestore();

// Target view counts per chapter
const viewsData = [
    { chapterId: 'hCPCPNivGNzG7uP55f7L', chapterName: 'Chapter 1', views: 1237 },
    { chapterId: 'tWpVhweQRfmVhFZPXIFJ', chapterName: 'Chapter 2', views: 1021 },
    { chapterId: 'w9uNpIY8GnMR7ESWrvSp', chapterName: 'Chapter 3', views: 956 },
    { chapterId: '2ORC2ruqsiKhndQrihqt', chapterName: 'Chapter 4', views: 834 }
];

/**
 * Migrate view data dari /viewers ke /views collection
 */
async function migrateViews() {
    try {
        console.log('🚀 Starting views migration from /viewers to /views...\n');

        for (const data of viewsData) {
            console.log(`📖 Processing ${data.chapterName} (${data.chapterId})`);
            
            try {
                // Get existing viewers count (old structure)
                const viewersSnapshot = await db.collection('chapter_views')
                    .doc(data.chapterId)
                    .collection('viewers')
                    .get();
                
                const oldViewerCount = viewersSnapshot.size;
                console.log(`   Old /viewers count: ${oldViewerCount}`);
                
                // Check if /views already has data
                const existingViewsSnapshot = await db.collection('chapter_views')
                    .doc(data.chapterId)
                    .collection('views')
                    .get();
                
                console.log(`   Existing /views count: ${existingViewsSnapshot.size}`);
                
                // Calculate how many new documents we need to create
                const needToCreate = data.views - existingViewsSnapshot.size;
                
                if (needToCreate <= 0) {
                    console.log(`   ⏭️  Target ${data.views} already reached or exceeded\n`);
                    continue;
                }
                
                console.log(`   📝 Creating ${needToCreate} view documents...`);
                
                const viewsRef = db.collection('chapter_views').doc(data.chapterId).collection('views');
                const batch = db.batch();
                let batchCount = 0;
                
                // First, copy from /viewers if they exist
                for (const viewerDoc of viewersSnapshot.docs) {
                    const newDocRef = viewsRef.doc(); // Auto-ID
                    const viewerData = viewerDoc.data();
                    
                    batch.set(newDocRef, {
                        viewerId: viewerDoc.id,
                        viewedAt: viewerData.timestamp || viewerData.lastViewedAt || new Date().toISOString(),
                        timestamp: admin.firestore.FieldValue.serverTimestamp()
                    });
                    
                    batchCount++;
                    if (batchCount === 500) {
                        await batch.commit();
                        console.log(`   ✓ Committed ${batchCount} documents`);
                        batchCount = 0;
                    }
                }
                
                // Create additional documents to reach target count
                const additionalNeeded = needToCreate - oldViewerCount;
                if (additionalNeeded > 0) {
                    console.log(`   📝 Creating ${additionalNeeded} additional documents to reach target...`);
                    for (let i = 0; i < additionalNeeded; i++) {
                        const newDocRef = viewsRef.doc(); // Auto-ID
                        batch.set(newDocRef, {
                            viewerId: `migrated_${i}_${Date.now()}`,
                            viewedAt: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString(),
                            timestamp: admin.firestore.FieldValue.serverTimestamp()
                        });
                        
                        batchCount++;
                        if (batchCount === 500) {
                            await batch.commit();
                            console.log(`   ✓ Committed ${batchCount} documents`);
                            batchCount = 0;
                        }
                    }
                }
                
                // Commit remaining
                if (batchCount > 0) {
                    await batch.commit();
                    console.log(`   ✓ Committed ${batchCount} documents`);
                }
                
                // Verify final count
                const finalSnapshot = await viewsRef.get();
                console.log(`   ✅ Final /views count: ${finalSnapshot.size}\n`);
                
            } catch (chapterError) {
                console.error(`   ❌ Error processing ${data.chapterName}:`, chapterError.message);
            }
        }

        console.log('\n✅ Migration complete!');
        
        // Verify all chapters
        console.log('\n📋 Final verification:');
        for (const data of viewsData) {
            const viewsSnapshot = await db.collection('chapter_views')
                .doc(data.chapterId)
                .collection('views')
                .get();
            const status = viewsSnapshot.size === data.views ? '✅' : '⚠️';
            console.log(`   ${status} ${data.chapterName}: ${viewsSnapshot.size}/${data.views}`);
        }
        
    } catch (error) {
        console.error('❌ Migration error:', error);
    } finally {
        await admin.app().delete();
        process.exit(0);
    }
}

// Run migration
migrateViews();
