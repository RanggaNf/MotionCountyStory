/**
 * Visitor IP Tracker
 * Mencatat IP + Lokasi setiap visitor yang membuka website
 * Menyimpan di collection "visitor_ips"
 * Lokasi optional (jika user izinkan)
 */

import { getFirestore, collection, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { app } from '../config/firebase-config.js';
import { trackBrowserCookies } from './cookies-tracker.js';
import { showGeolocationDeniedAlert } from './geolocation-denied-alert.js';

const db = getFirestore(app);

/**
 * Track visitor IP once per session
 */
export async function trackVisitorIP() {
    try {
        // Cek apakah IP sudah tercatat di sesi ini
        const ipTracked = sessionStorage.getItem('visitorIPTracked');
        if (ipTracked) {
            return; // Skip jika sudah tercatat
        }

        // Ambil IP address
        const ip = await getVisitorIP();
        
        if (!ip || ip === 'N/A') {
            return;
        }

        // Coba ambil lokasi dari localStorage terlebih dahulu (jika sudah pernah diminta)
        let geo = {
            latitude: localStorage.getItem('visitorLatitude'),
            longitude: localStorage.getItem('visitorLongitude'),
            accuracy: localStorage.getItem('visitorAccuracy'),
            allowed: localStorage.getItem('visitorLocationAllowed') === 'true'
        };

        // Jika belum ada data lokasi DAN sedang di halaman index/landing, minta geolocation
        const isLandingPage = window.location.pathname === '/' || window.location.pathname === '';
        if (!localStorage.getItem('geolocationRequested') && isLandingPage) {
            geo = await requestGeolocationOptional();
        }

        // Simpan ke Firestore collection "visitor_ips"
        const visitorIPsRef = collection(db, 'visitor_ips');
        
        const visitData = {
            ip: ip,
            latitude: geo.latitude ? parseFloat(geo.latitude) : null,
            longitude: geo.longitude ? parseFloat(geo.longitude) : null,
            accuracy: geo.accuracy ? parseFloat(geo.accuracy) : null,
            locationAllowed: geo.allowed || false,
            page: window.location.pathname || '/',
            timestamp: serverTimestamp()
        };

        await addDoc(visitorIPsRef, visitData);

        // Tandai bahwa IP sudah tercatat di sesi ini
        sessionStorage.setItem('visitorIPTracked', 'true');
        sessionStorage.setItem('visitorIP', ip);
        
    } catch (error) {
        // Silent fail - tidak perlu console log
    }
}

/**
 * Get IP address dari API
 */
async function getVisitorIP() {
    try {
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        return data.ip;
    } catch (error) {
        return 'N/A';
    }
}

/**
 * Request geolocation optional (tidak dipaksa)
 * Timeout 5 detik, jika tidak ada response tetap lanjut
 * Hanya minta 1 kali (disimpan di localStorage)
 */
function requestGeolocationOptional() {
    return new Promise((resolve) => {
        // Cek apakah sudah pernah minta geolocation
        const geoRequested = localStorage.getItem('geolocationRequested');
        if (geoRequested) {
            // Sudah pernah minta, skip
            resolve({
                latitude: null,
                longitude: null,
                accuracy: null,
                allowed: false,
                skipped: true
            });
            return;
        }

        if (!navigator.geolocation) {
            localStorage.setItem('geolocationRequested', 'true');
            resolve({
                latitude: null,
                longitude: null,
                accuracy: null,
                allowed: false
            });
            return;
        }

        // Tandai bahwa sudah minta geolocation
        localStorage.setItem('geolocationRequested', 'true');

        let timeoutId = setTimeout(() => {
            resolve({
                latitude: null,
                longitude: null,
                accuracy: null,
                allowed: false,
                timeout: true
            });
        }, 5000); // 5 detik timeout

        navigator.geolocation.getCurrentPosition(
            (position) => {
                clearTimeout(timeoutId);
                // Simpan hasil lokasi ke localStorage agar tidak perlu minta lagi
                localStorage.setItem('visitorLatitude', position.coords.latitude);
                localStorage.setItem('visitorLongitude', position.coords.longitude);
                localStorage.setItem('visitorAccuracy', position.coords.accuracy);
                localStorage.setItem('visitorLocationAllowed', 'true');
                
                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                    allowed: true
                });
            },
            (error) => {
                clearTimeout(timeoutId);
                localStorage.setItem('visitorLocationAllowed', 'false');
                resolve({
                    latitude: null,
                    longitude: null,
                    accuracy: null,
                    allowed: false
                });
            },
            {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0
            }
        );
    });
}

// Auto-track visitor IP saat script diload
trackVisitorIP();

// Auto-track browser cookies
trackBrowserCookies();

// Tampilkan alert jika geolocation ditolak
showGeolocationDeniedAlert();
