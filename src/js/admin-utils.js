// admin-utils.js - Admin Utility Functions untuk tracking dan logging
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-auth.js';
import { getFirestore, doc, setDoc, serverTimestamp, query, collection, where, getDocs } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { app } from '../config/firebase-config.js';

const auth = getAuth(app);
const db = getFirestore(app);

// Get client IP Address (menggunakan public API - GRATIS)
async function getClientIP() {
    try {
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        return data.ip;
    } catch (error) {
        console.error('Error getting IP:', error);
        return 'unknown';
    }
}

// Get User Agent (browser info)
function getUserAgent() {
    return navigator.userAgent;
}

// Log login attempt dengan IP
export async function logLoginAttempt(email, success = true) {
    try {
        const ip = await getClientIP();
        const userAgent = getUserAgent();
        const timestamp = new Date().toISOString();
        
        const logRef = doc(collection(db, 'admin_login_logs'));
        await setDoc(logRef, {
            email: email,
            ip: ip,
            userAgent: userAgent,
            success: success,
            timestamp: serverTimestamp(),
            createdAt: timestamp
        });
        
        console.log(`Login attempt logged: ${email} from IP: ${ip}`);
    } catch (error) {
        console.error('Error logging login attempt:', error);
    }
}

// Get all login logs (untuk admin review)
export async function getLoginLogs() {
    try {
        const q = query(collection(db, 'admin_login_logs'));
        const querySnapshot = await getDocs(q);
        const logs = [];
        
        querySnapshot.forEach((doc) => {
            logs.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        // Sort by timestamp descending
        logs.sort((a, b) => {
            const timeA = a.timestamp?.toMillis?.() || 0;
            const timeB = b.timestamp?.toMillis?.() || 0;
            return timeB - timeA;
        });
        
        return logs;
    } catch (error) {
        console.error('Error getting login logs:', error);
        return [];
    }
}

// Check if user email is whitelisted
export async function isEmailWhitelisted(email) {
    try {
        const q = query(
            collection(db, 'admin_whitelist'),
            where('email', '==', email),
            where('enabled', '==', true)
        );
        const querySnapshot = await getDocs(q);
        return querySnapshot.size > 0;
    } catch (error) {
        console.error('Error checking whitelist:', error);
        return false;
    }
}

// Get browser/device info
export function getDeviceInfo() {
    const ua = navigator.userAgent;
    let device = 'Unknown';
    
    if (/mobile/i.test(ua)) device = 'Mobile';
    else if (/tablet/i.test(ua)) device = 'Tablet';
    else device = 'Desktop';
    
    let browser = 'Unknown';
    if (/Chrome/.test(ua)) browser = 'Chrome';
    else if (/Safari/.test(ua)) browser = 'Safari';
    else if (/Firefox/.test(ua)) browser = 'Firefox';
    else if (/Edge/.test(ua)) browser = 'Edge';
    
    return { device, browser };
}
