// src/js/views-counter.js
// View Counter Module menggunakan Firestore
// Struktur: chapter_views/{chapterId}/viewers/{viewerId}
// viewerId = hash dari IP + User-Agent untuk tracking pembaca tanpa login
import { doc, setDoc, collection, onSnapshot, getDoc, getDocs, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js";

// Import dari firebase-config.js
import { db } from '../config/firebase-config.js';

const DEBUG = false; // Set to false untuk production - disable console logs
const viewedChapters = new Set();
let currentViewerId = null;

/**
 * Generate viewer ID dari IP + User-Agent atau LocalStorage fallback
 * Ini untuk tracking pembaca tanpa perlu login
 */
async function generateViewerId() {
    try {
        if (currentViewerId) return currentViewerId;

        // Check if viewer ID sudah disimpan di LocalStorage
        const storedViewerId = localStorage.getItem('viewerId');
        if (storedViewerId) {
            currentViewerId = storedViewerId;
            if (DEBUG) console.log(`✓ Viewer ID loaded from localStorage: ${currentViewerId}`);
            return currentViewerId;
        }

        // Get IP dari backend API
        let ipAddress = 'unknown';
        try {
            const ipResponse = await fetch('https://api.ipify.org?format=json', { 
                mode: 'cors',
                timeout: 2000 
            });
            if (ipResponse.ok) {
                const ipData = await ipResponse.json();
                ipAddress = ipData.ip;
                if (DEBUG) console.log(`✓ IP fetched: ${ipAddress}`);
            }
        } catch (ipError) {
            if (DEBUG) console.log('Could not fetch IP, using user-agent only:', ipError.message);
            // Continue dengan user-agent saja jika IP fetch gagal
        }

        // Combine IP + User-Agent untuk unique fingerprint
        const userAgent = navigator.userAgent;
        const fingerprint = `${ipAddress}|${userAgent}`;
        
        // Hash fingerprint menggunakan crypto
        currentViewerId = await hashString(fingerprint);
        
        // Save ke localStorage untuk consistency
        try {
            localStorage.setItem('viewerId', currentViewerId);
            if (DEBUG) console.log(`✓ Viewer ID saved to localStorage`);
        } catch (storageError) {
            if (DEBUG) console.log('LocalStorage not available:', storageError.message);
        }
        
        if (DEBUG) console.log(`✓ Viewer ID generated: ${currentViewerId}`);
        return currentViewerId;
    } catch (error) {
        console.error('Error generating viewer ID:', error);
        // Fallback: gunakan random ID dan save ke localStorage
        currentViewerId = `viewer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        try {
            localStorage.setItem('viewerId', currentViewerId);
        } catch (e) {
            // localStorage tidak available
        }
        if (DEBUG) console.log(`✓ Viewer ID generated (fallback): ${currentViewerId}`);
        return currentViewerId;
    }
}

/**
 * Hash string menggunakan SHA-256
 */
async function hashString(str) {
    try {
        const buffer = new TextEncoder().encode(str);
        const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return hashHex.substring(0, 32); // Ambil 32 char pertama
    } catch (error) {
        if (DEBUG) console.log('Hash error, using fallback:', error);
        // Fallback simple hash
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(16);
    }
}

/**
 * Increment view count menggunakan Firestore
 * BARU: Setiap view = dokumen baru dengan viewId unique
 * Struktur: chapter_views/{chapterId}/views/{viewId}
 * viewId = timestamp + random (ensure unique)
 * 
 * PENTING: Setiap pembukaan chapter akan SELALU increment count
 * Tidak ada cooldown - setiap klik = +1 view
 */
export async function incrementViewCount(chapterId = 'total') {
    try {
        // Generate viewer ID (untuk reference, tapi bukan primary key)
        if (!currentViewerId) {
            await generateViewerId();
        }

        if (!currentViewerId) {
            if (DEBUG) console.log('Could not generate viewer ID, skipping view count');
            return false;
        }

        // Create unique view document dengan auto-ID di /views collection
        const viewsRef = collection(db, `chapter_views/${chapterId}/views`);
        
        // Add new view record (auto ID dari Firestore)
        await addDoc(viewsRef, {
            viewerId: currentViewerId,
            viewedAt: new Date().toISOString(),
            timestamp: serverTimestamp()
        });

        // BACKWARD COMPAT: Also update /viewers untuk maintain old data structure
        // Ini memastikan data lama tetap visible dalam count
        const viewersRef = doc(db, `chapter_views/${chapterId}/viewers/${currentViewerId}`);
        await setDoc(viewersRef, {
            lastViewedAt: new Date().toISOString(),
            viewerId: currentViewerId,
        }, { merge: true });

        if (DEBUG) console.log(`✓ View count incremented for ${chapterId}`);
        
        return true;
    } catch (error) {
        console.error('Error incrementing view count:', error);
        
        // Log quota errors specifically
        if (error.message && error.message.includes('RESOURCE_EXHAUSTED')) {
            console.warn('⚠️ Firebase quota exceeded - view count not incremented (will retry after quota reset)');
        }
        
        // Don't fail user experience - just log error
        return false;
    }
}

/**
 * Get view count sekali (tanpa real-time listener) - lebih cepat
 * Digunakan untuk index page display
 * Query collection /views dan /viewers, return combined count
 */
export async function getViewCountOnce(chapterId = 'total') {
    try {
        // Count dari /views (new views)
        const viewsRef = collection(db, `chapter_views/${chapterId}/views`);
        const viewsSnapshot = await getDocs(viewsRef);
        const viewsCount = viewsSnapshot.size;
        
        // Count dari /viewers (old viewers - backward compat)
        const viewersRef = collection(db, `chapter_views/${chapterId}/viewers`);
        const viewersSnapshot = await getDocs(viewersRef);
        const viewersCount = viewersSnapshot.size;
        
        // Total = views + viewers (avoid double counting if migrated)
        const totalCount = viewsCount + viewersCount;
        
        if (DEBUG) console.log(`View count for ${chapterId}: ${viewsCount} new views + ${viewersCount} old viewers = ${totalCount} total`);
        
        return totalCount;
    } catch (error) {
        console.error('Error getting view count:', error);
        return 0;
    }
}

/**
 * Get view count untuk chapter tertentu
 * Menghitung jumlah unique viewers dari collection size
 * DEPRECATED: Terlalu lambat, gunakan getViewCountOnce untuk display
 */
export function getViewCount(chapterId = 'total', callback) {
    try {
        const viewersRef = collection(db, `chapter_views/${chapterId}/viewers`);
        
        // Real-time listener untuk count
        const unsubscribe = onSnapshot(viewersRef, (snapshot) => {
            const count = snapshot.size; // Jumlah unique viewers
            
            if (DEBUG) console.log(`View count for ${chapterId}: ${count}`);
            
            if (callback) {
                callback(count);
            }
            
            // Update display element jika ada
            const viewsElement = document.getElementById(`views-${chapterId}`);
            if (viewsElement) {
                const countElement = viewsElement.querySelector('.count');
                if (countElement) {
                    countElement.textContent = formatViewCount(count);
                }
            }
        }, (error) => {
            console.error('Error listening to view count:', error);
            
            // Handle quota errors gracefully
            if (error.message && error.message.includes('RESOURCE_EXHAUSTED')) {
                console.warn('⚠️ Firebase quota exceeded - view count temporarily unavailable');
                if (callback) callback(0);
                return;
            }
            
            if (callback) callback(0);
        });

        return unsubscribe; // Return unsubscribe function
    } catch (error) {
        console.error('Error getting view count:', error);
        
        // ✅ NEW: Handle quota errors
        if (error.message && error.message.includes('RESOURCE_EXHAUSTED')) {
            console.warn('⚠️ Firebase quota exceeded - view count temporarily unavailable');
        }
        
        if (callback) callback(0);
        return () => {}; // Return dummy unsubscribe
    }
}

/**
 * Display view count di element tertentu
 */
export function displayViewCount(elementId, chapterId = 'total') {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    getViewCount(chapterId, (count) => {
        element.textContent = formatViewCount(count);
    });
}

/**
 * Format view count menjadi readable (e.g. 1.2K, 1.5M)
 */
function formatViewCount(count) {
    if (count >= 1000000) {
        return (count / 1000000).toFixed(1) + 'M';
    }
    if (count >= 1000) {
        return (count / 1000).toFixed(1) + 'K';
    }
    return count.toString();
}

/**
 * Initialize on module load
 */
generateViewerId().catch(err => console.log('Viewer ID generation optional:', err));
