/**
 * Security Visitor Logger
 * Logs visitor IP and security data to Firestore
 */

import { db } from '../config/firebase-config.js';
import { collection, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';

/**
 * Log visitor data to Firestore
 */
export async function logVisitorData(visitorData) {
    try {
        const visitorLogsRef = collection(db, 'security_visitor_logs');
        
        await addDoc(visitorLogsRef, {
            ...visitorData,
            timestamp: serverTimestamp()
        });
        
        console.log('✅ Visitor data logged');
        return true;
    } catch (error) {
        console.error('Error logging visitor data:', error);
        return false;
    }
}
