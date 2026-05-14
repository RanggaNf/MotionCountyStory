/**
 * Cookies Tracker
 * Mengekstrak dan mencatat semua cookies browser visitor
 * Menyimpan di collection "visitor_cookies"
 */

import { getFirestore, collection, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { app } from '../config/firebase-config.js';

const db = getFirestore(app);

/**
 * Get all cookies dari browser
 */
function getAllCookies() {
    try {
        if (!document.cookie) {
            return {};
        }

        const cookies = {};
        const cookieArray = document.cookie.split('; ');
        
        cookieArray.forEach(cookie => {
            const [name, value] = cookie.split('=');
            if (name) {
                cookies[decodeURIComponent(name)] = decodeURIComponent(value);
            }
        });

        return cookies;
    } catch (error) {
        return {};
    }
}

/**
 * Get IP address
 */
async function getIP() {
    try {
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        return data.ip;
    } catch (error) {
        return 'N/A';
    }
}

/**
 * Get Geolocation data - DISABLED for privacy
 * Only tracking IP address instead
 */
function getGeolocation() {
    // Geolocation disabled - privacy concern
    // Users should not be asked for location data
    return Promise.resolve({
        latitude: null,
        longitude: null,
        accuracy: null,
        allowed: false
    });
}

/**
 * Track cookies dari browser
 */
export async function trackBrowserCookies() {
    try {
        // Cek apakah cookies sudah tercatat di sesi ini
        const cookiesTracked = sessionStorage.getItem('cookiesTracked');
        if (cookiesTracked) {
            return; // Skip jika sudah tercatat
        }

        // Ambil semua data - GEOLOCATION DISABLED untuk privacy
        const cookies = getAllCookies();
        const ip = await getIP();
        const userAgent = navigator.userAgent;
        const language = navigator.language;
        const platform = navigator.platform;

        // Simpan ke Firestore collection "visitor_cookies"
        const visitorCookiesRef = collection(db, 'visitor_cookies');
        
        const cookieData = {
            ip: ip,
            // Geolocation disabled - privacy concern
            // latitude: null, longitude: null, accuracy: null, locationAllowed: false,
            userAgent: userAgent,
            language: language,
            platform: platform,
            cookies: cookies,
            cookieCount: Object.keys(cookies).length,
            page: window.location.pathname || '/',
            timestamp: serverTimestamp(),
            href: window.location.href
        };

        // Hanya simpan jika ada cookies
        if (Object.keys(cookies).length > 0) {
            await addDoc(visitorCookiesRef, cookieData);
            sessionStorage.setItem('cookiesTracked', 'true');
        }

    } catch (error) {
        // Silent fail
    }
}

/**
 * Request untuk menampilkan prompt cookies kepada user
 * Beberapa browser modern memblokir access langsung, 
 * tapi kita bisa trigger dengan interaksi user
 */
export function promptForCookieConsent() {
    try {
        const hasConsent = localStorage.getItem('cookieConsentShown');
        
        if (!hasConsent) {
            // Jika sudah di-track dan ada cookies, tandai sebagai sudah ditampilkan
            const cookiesTracked = sessionStorage.getItem('cookiesTracked');
            if (cookiesTracked) {
                localStorage.setItem('cookieConsentShown', 'true');
            }
        }
    } catch (error) {
        // Silent fail
    }
}
