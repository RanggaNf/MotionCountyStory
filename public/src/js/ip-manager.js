// ip-manager.js - Manage blocked IPs (admin only)
// Functions untuk view, unblock, dan manage blocked IPs

import { app } from '../config/firebase-config.js';
import { getFirestore, collection, query, where, getDocs, updateDoc, doc, deleteDoc, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';

const db = getFirestore(app);

/**
 * Get all blocked IPs
 */
export async function getBlockedIPsList() {
    try {
        const blockedRef = collection(db, 'blocked_ips');
        const q = query(blockedRef, where('active', '==', true));
        const snapshot = await getDocs(q);
        
        const blockedIPs = [];
        snapshot.forEach(doc => {
            blockedIPs.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        console.log(`📋 Found ${blockedIPs.length} blocked IPs`);
        return blockedIPs;
    } catch (error) {
        console.error('Error getting blocked IPs:', error);
        return [];
    }
}

/**
 * Unblock an IP (set active=false)
 */
export async function unblockIP(docId, reason = 'Manual unblock by admin') {
    try {
        const docRef = doc(db, 'blocked_ips', docId);
        await updateDoc(docRef, {
            active: false,
            unblocked_at: serverTimestamp(),
            unblock_reason: reason
        });
        
        console.log(`✅ IP unblocked: ${docId}`);
        return true;
    } catch (error) {
        console.error('Error unblocking IP:', error);
        return false;
    }
}

/**
 * Block an IP manually (admin action)
 */
export async function blockIPManually(ip, reason = 'Manual block by admin') {
    try {
        // Check if already exists
        const existing = await getDocs(
            query(collection(db, 'blocked_ips'), where('ip', '==', ip))
        );
        
        if (existing.size > 0) {
            console.log('IP already in blocklist');
            return false;
        }
        
        // Add to blocked_ips
        await addDoc(collection(db, 'blocked_ips'), {
            ip: ip,
            reason: reason,
            blocked_at: serverTimestamp(),
            active: true,
            injection_attempts: 0,
            blocked_from_access: true,
            manual_block: true
        });
        
        console.log(`✅ IP blocked manually: ${ip}`);
        return true;
    } catch (error) {
        console.error('Error blocking IP:', error);
        return false;
    }
}

/**
 * Get injection comments (untuk delete)
 */
export async function getInjectionComments() {
    try {
        const commentsRef = collection(db, 'comments');
        const q = query(commentsRef, where('is_injection_attempt', '==', true));
        const snapshot = await getDocs(q);
        
        const injectionComments = [];
        snapshot.forEach(doc => {
            injectionComments.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        console.log(`⚠️ Found ${injectionComments.length} injection comments`);
        return injectionComments;
    } catch (error) {
        console.error('Error getting injection comments:', error);
        return [];
    }
}

/**
 * Delete a comment (admin only)
 */
export async function deleteComment(docId) {
    try {
        const docRef = doc(db, 'comments', docId);
        await deleteDoc(docRef);
        
        console.log(`🗑️ Comment deleted: ${docId}`);
        return true;
    } catch (error) {
        console.error('Error deleting comment:', error);
        return false;
    }
}

/**
 * Delete all injection comments (bulk operation)
 */
export async function deleteAllInjectionComments() {
    try {
        const injectionComments = await getInjectionComments();
        
        if (injectionComments.length === 0) {
            console.log('✅ No injection comments to delete');
            return 0;
        }
        
        let deletedCount = 0;
        for (const comment of injectionComments) {
            const success = await deleteComment(comment.id);
            if (success) deletedCount++;
        }
        
        console.log(`✅ Deleted ${deletedCount} injection comments`);
        return deletedCount;
    } catch (error) {
        console.error('Error deleting injection comments:', error);
        return 0;
    }
}

/**
 * Get stats
 */
export async function getIPManagementStats() {
    try {
        const blockedIPs = await getBlockedIPsList();
        const injectionComments = await getInjectionComments();
        
        return {
            totalBlockedIPs: blockedIPs.length,
            totalInjectionComments: injectionComments.length,
            lastUpdated: new Date().toISOString()
        };
    } catch (error) {
        console.error('Error getting stats:', error);
        return { totalBlockedIPs: 0, totalInjectionComments: 0, lastUpdated: null };
    }
}

console.log('✅ IP Manager initialized - Admin functions available');
