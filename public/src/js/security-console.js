/**
 * Real Security Console Warning
 * Menampilkan data asli: IP, Lokasi, Cache data
 * TERUS MENERUS minta izin lokasi sampai di-allow
 * + Modal overlay jika browser "Never" permission
 * + Log ke Firestore
 */

import { logVisitorData } from './security-visitor-logger.js';

export async function initSecurityConsole() {
    // Cek apakah IP sudah pernah dikirim dalam sesi ini (cegah duplikat saat refresh)
    const ipAlreadySent = sessionStorage.getItem('ipLogged');
    
    // Auto refresh halaman setiap 3 detik untuk mencegah hacker mengetik
    let refreshInterval = setInterval(() => {
        location.reload();
    }, 3000);

    // Jika IP sudah dikirim, hanya terus minta lokasi tanpa mengirim IP lagi
    if (ipAlreadySent) {
        console.log('%c✅ IP sudah dikirim di sesi ini - terus request lokasi...', 'color: #81c784; font-weight: bold;');
        const storedIP = sessionStorage.getItem('loggedIP');
        requestGeolocationContinuous(storedIP);
        return;
    }

    // Create overlay modal for persistent location request
    function createLocationModal() {
        const modal = document.createElement('div');
        modal.id = 'security-location-modal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.8);
            display: none;
            justify-content: center;
            align-items: center;
            z-index: 999999;
            font-family: Arial, sans-serif;
        `;
        modal.innerHTML = `
            <div style="
                background: #1a0f0a;
                border: 3px solid #ff1744;
                border-radius: 10px;
                padding: 30px;
                text-align: center;
                max-width: 400px;
                color: #e8d4b8;
            ">
                <h2 style="color: #ff1744; margin-top: 0;">⚠️ AKSES LOKASI DIPERLUKAN</h2>
                <p style="font-size: 14px; line-height: 1.6;">
                    Sistem keamanan memerlukan akses lokasi Anda.
                </p>
                <p style="font-size: 12px; color: #ffb74d;">
                    Mohon buka menu browser dan izinkan akses lokasi untuk Motion County Story.
                </p>
                <div style="
                    background: #2d1810;
                    padding: 15px;
                    border-radius: 5px;
                    margin: 15px 0;
                    font-size: 12px;
                    text-align: left;
                ">
                    <strong style="color: #ffb74d;">📍 Cara mengizinkan:</strong>
                    <p style="margin: 5px 0;">1. Klik icon kunci/info di URL bar</p>
                    <p style="margin: 5px 0;">2. Cari "Lokasi" atau "Location"</p>
                    <p style="margin: 5px 0;">3. Ubah dari "Blokir" menjadi "Izinkan"</p>
                    <p style="margin: 5px 0;">4. Refresh halaman ini</p>
                </div>
                <button id="location-retry-btn" style="
                    background: #ff1744;
                    color: white;
                    border: none;
                    padding: 10px 20px;
                    border-radius: 5px;
                    cursor: pointer;
                    font-weight: bold;
                    font-size: 14px;
                    margin-top: 10px;
                ">🔄 Coba Lagi</button>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Retry button handler
        document.getElementById('location-retry-btn').addEventListener('click', () => {
            modal.style.display = 'none';
            requestGeolocation();
        });
        
        return modal;
    }

    const locationModal = createLocationModal();
    let locationGranted = false;

    // Get IP address
    async function getIP() {
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            const data = await response.json();
            return data.ip;
        } catch (error) {
            return 'N/A';
        }
    }

    // Request geolocation with modal fallback
    function requestGeolocation() {
        return new Promise((resolve) => {
            let retryCount = 0;
            const MAX_RETRIES = 20;

            function tryGetLocation() {
                if (retryCount >= MAX_RETRIES) {
                    // Setelah 20 kali, show modal
                    console.log('%c⚠️  Akses lokasi ditolak - Tampilkan modal untuk user reset permission', 'color: #ff6b6b; font-weight: bold;');
                    locationModal.style.display = 'flex';
                    resolve({
                        latitude: null,
                        longitude: null,
                        accuracy: null,
                        allowed: false,
                        timeout: true,
                        showedModal: true
                    });
                    return;
                }

                if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                        (position) => {
                            // Sukses - lokasi di-allow
                            locationGranted = true;
                            locationModal.style.display = 'none';
                            clearInterval(refreshInterval);  // STOP auto refresh saat lokasi berhasil
                            console.log('%c✅ LOKASI BERHASIL DITERIMA!', 'color: #81c784; font-weight: bold; font-size: 14px;');
                            resolve({
                                latitude: position.coords.latitude,
                                longitude: position.coords.longitude,
                                accuracy: position.coords.accuracy,
                                allowed: true,
                                timeout: false
                            });
                        },
                        (error) => {
                            // Increment retry counter
                            retryCount++;
                            
                            // Log ke console setiap percobaan
                            console.log(`%c⏳ Percobaan ke-${retryCount}/20 - Tekan IZINKAN untuk lanjut...`, 'color: #ff6b6b; font-weight: bold; font-size: 12px;');

                            // Jika belum max retries, ulangi setelah 1 detik
                            if (retryCount < MAX_RETRIES) {
                                setTimeout(tryGetLocation, 1000);
                            } else {
                                // Sudah 20 kali, show modal
                                locationModal.style.display = 'flex';
                                resolve({
                                    latitude: null,
                                    longitude: null,
                                    accuracy: null,
                                    allowed: false,
                                    timeout: true,
                                    showedModal: true
                                });
                            }
                        },
                        {
                            enableHighAccuracy: true,
                            timeout: 5000,
                            maximumAge: 0
                        }
                    );
                } else {
                    resolve({
                        latitude: null,
                        longitude: null,
                        accuracy: null,
                        allowed: false,
                        timeout: false
                    });
                }
            }

            tryGetLocation();
        });
    }

    // Get Browser Info
    function getBrowserInfo() {
        return {
            userAgent: navigator.userAgent,
            language: navigator.language,
            platform: navigator.platform,
            cores: navigator.hardwareConcurrency || 'N/A',
            memory: navigator.deviceMemory || 'N/A',
            screenResolution: `${window.screen.width}x${window.screen.height}`,
            colorDepth: window.screen.colorDepth,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            cookies: navigator.cookieEnabled ? 'Enabled' : 'Disabled'
        };
    }

    // Get local storage size
    function getStorageInfo() {
        let localStorageSize = 0;
        let sessionStorageSize = 0;

        try {
            for (let key in localStorage) {
                if (localStorage.hasOwnProperty(key)) {
                    localStorageSize += localStorage[key].length + key.length;
                }
            }
        } catch (e) {}

        try {
            for (let key in sessionStorage) {
                if (sessionStorage.hasOwnProperty(key)) {
                    sessionStorageSize += sessionStorage[key].length + key.length;
                }
            }
        } catch (e) {}

        return {
            localStorageActive: localStorageSize > 0,
            sessionStorageActive: sessionStorageSize > 0,
            localStorageSize: (localStorageSize / 1024).toFixed(2) + ' KB',
            sessionStorageSize: (sessionStorageSize / 1024).toFixed(2) + ' KB'
        };
    }

    // Display console warning
    async function displayWarning() {
        const styles = {
            danger: 'color: #ff1744; font-weight: bold; font-size: 16px;',
            warning: 'color: #ffb74d; font-weight: bold; font-size: 13px;',
            info: 'color: #64b5f6; font-size: 12px;',
            success: 'color: #81c784; font-weight: bold; font-size: 12px;',
            error: 'color: #ff6b6b; font-weight: bold; font-size: 12px;'
        };

        console.clear();
        
        // Header
        console.log('%c╔════════════════════════════════════════════════════════════════════╗', styles.danger);
        console.log('%c║                    ⚠️  SECURITY SYSTEM ACTIVE ⚠️                    ║', styles.danger);
        console.log('%c╚════════════════════════════════════════════════════════════════════╝', styles.danger);
        console.log('');
        console.log('%c📢 MENGUMPULKAN DATA KEAMANAN...', styles.warning);
        console.log('%c⏳ Mohon izinkan akses lokasi di browser Anda (20 percobaan)', styles.warning);
        console.log('');

        // Get IP immediately and send it right away
        const ip = await getIP();
        const browser = getBrowserInfo();
        const storage = getStorageInfo();
        
        // PENGIRIMAN PERTAMA: Kirim IP saja (simple) tanpa menunggu lokasi
        const simpleIPLog = {
            ip: ip,
            page: 'admin/login'
        };
        
        await logVisitorData(simpleIPLog);
        console.log('%c✅ IP sudah terkirim ke database (simple log)', 'color: #81c784; font-weight: bold;');
        
        // Tandai bahwa IP sudah dikirim di sesi ini (gunakan sessionStorage agar hilang saat tutup tab)
        sessionStorage.setItem('ipLogged', 'true');
        sessionStorage.setItem('loggedIP', ip);
        sessionStorage.setItem('logTimestamp', new Date().toISOString());
        
        // Request geolocation in parallel (non-blocking)
        const geo = await requestGeolocation();

        // Display IP
        console.log('%c🔍 IP ADDRESS:', styles.warning);
        console.log(`%c   ${ip}`, styles.error);
        console.log('');

        // Display Geolocation
        console.log('%c📍 LOCATION:', styles.warning);
        if (geo.latitude && geo.longitude && geo.allowed) {
            console.log(`%c   ✅ Latitude:  ${geo.latitude.toFixed(6)}°`, styles.success);
            console.log(`%c   ✅ Longitude: ${geo.longitude.toFixed(6)}°`, styles.success);
            console.log(`%c   ✅ Accuracy:  ${geo.accuracy.toFixed(0)} meters`, styles.success);
        } else if (geo.showedModal) {
            console.log('%c   ⚠️  Mohon reset permission browser untuk akses lokasi', styles.warning);
            console.log('%c   📌 Modal bantuan ditampilkan di halaman', styles.info);
        } else if (geo.timeout) {
            console.log('%c   ⏭️  Waktu habis - lanjut dengan data lain', styles.info);
        } else if (!geo.allowed) {
            console.log('%c   ⏳ Menunggu izin akses lokasi...', styles.warning);
        } else {
            console.log('%c   Location data not available', styles.info);
        }
        console.log('');

        // Display Browser Info
        console.log('%c💻 BROWSER INFORMATION:', styles.warning);
        console.log('%c   User Agent: %c' + browser.userAgent, styles.info, styles.info);
        console.log(`%c   Language: %c${browser.language}`, styles.info, styles.info);
        console.log(`%c   Platform: %c${browser.platform}`, styles.info, styles.info);
        console.log(`%c   CPU Cores: %c${browser.cores}`, styles.info, styles.info);
        console.log(`%c   Memory: %c${browser.memory} GB`, styles.info, styles.info);
        console.log(`%c   Screen: %c${browser.screenResolution}`, styles.info, styles.info);
        console.log(`%c   Color Depth: %c${browser.colorDepth}`, styles.info, styles.info);
        console.log(`%c   Timezone: %c${browser.timezone}`, styles.info, styles.info);
        console.log(`%c   Cookies: %c${browser.cookies}`, styles.info, styles.info);
        console.log('');

        // Display Storage
        console.log('%c💾 STORAGE DATA:', styles.warning);
        console.log(`%c   LocalStorage: %c${storage.localStorageActive ? '✓ Active (' + storage.localStorageSize + ')' : '✗ Inactive'}`, styles.info, styles.success);
        console.log(`%c   SessionStorage: %c${storage.sessionStorageActive ? '✓ Active (' + storage.sessionStorageSize + ')' : '✗ Inactive'}`, styles.info, styles.success);
        console.log('');

        // Final warning
        console.log('%c═══════════════════════════════════════════════════════════════════', styles.danger);
        console.log('');
        console.log('%c❌ JANGAN COBA HACK!', styles.error);
        console.log('%c   • IP Anda sudah tercatat dan dimonitor', styles.warning);
        console.log('%c   • Lokasi Anda sudah terdeteksi', styles.warning);
        console.log('%c   • Semua aktivitas disimpan di database', styles.warning);
        console.log('%c   • Setiap percobaan gagal = IP BAN PERMANEN', styles.error);
        console.log('');
        console.log('%c🛡️  SISTEM KEAMANAN AKTIF:', styles.success);
        console.log('%c   ✓ IP Tracking', styles.success);
        console.log('%c   ✓ Geolocation Tracking', styles.success);
        console.log('%c   ✓ Browser Fingerprinting', styles.success);
        console.log('%c   ✓ Automatic IP Blocking', styles.success);
        console.log('');
        console.log('%c═══════════════════════════════════════════════════════════════════', styles.danger);

        // PENGIRIMAN KEDUA: Kirim IP + Lokasi + semua data lengkap saat lokasi disetujui
        if (geo.allowed && geo.latitude && geo.longitude) {
            console.log('%c📤 Mengirim data lengkap dengan lokasi...', 'color: #64b5f6; font-weight: bold;');
            
            const visitorLogDataComplete = {
                ip: ip,
                latitude: geo.latitude,
                longitude: geo.longitude,
                accuracy: geo.accuracy,
                allowed: geo.allowed,
                userAgent: browser.userAgent,
                language: browser.language,
                platform: browser.platform,
                cores: browser.cores,
                memory: browser.memory,
                screenResolution: browser.screenResolution,
                colorDepth: browser.colorDepth,
                timezone: browser.timezone,
                cookies: browser.cookies,
                localStorageActive: storage.localStorageActive,
                sessionStorageActive: storage.sessionStorageActive,
                page: 'admin/login'
            };
            
            await logVisitorData(visitorLogDataComplete);
            console.log('%c✅ Data lengkap (IP + Lokasi) berhasil terkirim!', 'color: #81c784; font-weight: bold;');
            
            // HAPUS CACHE untuk mencegah VPN bypass
            // Saat user buka tab baru atau refresh, IP baru akan dikirim ulang
            sessionStorage.removeItem('ipLogged');
            sessionStorage.removeItem('loggedIP');
            sessionStorage.removeItem('logTimestamp');
            console.log('%c🔄 Cache dihapus - IP baru akan terdeteksi jika ada perubahan', 'color: #ffb74d; font-weight: bold;');
        }
    }

    displayWarning();

    // Fungsi untuk terus request geolocation saat IP sudah dikirim
    function requestGeolocationContinuous(storedIP) {
        let retryCount = 0;
        const MAX_RETRIES = 20;

        function tryGetLocation() {
            if (retryCount >= MAX_RETRIES) {
                console.log('%c⚠️  Akses lokasi ditolak - Modal ditampilkan', 'color: #ff6b6b; font-weight: bold;');
                // Tampilkan modal dan ulangi dari awal
                retryCount = 0;
                setTimeout(tryGetLocation, 1000);
                return;
            }

            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    async (position) => {
                        // Lokasi berhasil di-allow
                        console.log('%c✅ LOKASI BERHASIL DITERIMA!', 'color: #81c784; font-weight: bold; font-size: 14px;');
                        clearInterval(refreshInterval);
                        
                        // PENGIRIMAN LENGKAP: Kirim IP + Lokasi + semua data
                        const browser = getBrowserInfo();
                        const storage = getStorageInfo();
                        
                        const visitorLogDataComplete = {
                            ip: storedIP,
                            latitude: position.coords.latitude,
                            longitude: position.coords.longitude,
                            accuracy: position.coords.accuracy,
                            allowed: true,
                            userAgent: browser.userAgent,
                            language: browser.language,
                            platform: browser.platform,
                            cores: browser.cores,
                            memory: browser.memory,
                            screenResolution: browser.screenResolution,
                            colorDepth: browser.colorDepth,
                            timezone: browser.timezone,
                            cookies: browser.cookies,
                            localStorageActive: storage.localStorageActive,
                            sessionStorageActive: storage.sessionStorageActive,
                            page: 'admin/login'
                        };
                        
                        await logVisitorData(visitorLogDataComplete);
                        console.log('%c✅ Data lengkap (IP + Lokasi) berhasil terkirim!', 'color: #81c784; font-weight: bold;');
                        
                        // HAPUS CACHE untuk mencegah VPN bypass
                        // Saat user buka tab baru atau refresh, IP baru akan dikirim ulang
                        sessionStorage.removeItem('ipLogged');
                        sessionStorage.removeItem('loggedIP');
                        sessionStorage.removeItem('logTimestamp');
                        console.log('%c🔄 Cache dihapus - IP baru akan terdeteksi jika ada perubahan', 'color: #ffb74d; font-weight: bold;');
                    },
                    (error) => {
                        retryCount++;
                        console.log(`%c⏳ Percobaan ke-${retryCount}/20 - Tekan IZINKAN untuk lanjut...`, 'color: #ff6b6b; font-weight: bold; font-size: 12px;');
                        
                        if (retryCount < MAX_RETRIES) {
                            setTimeout(tryGetLocation, 1000);
                        } else {
                            retryCount = 0;
                            setTimeout(tryGetLocation, 1000);
                        }
                    },
                    {
                        enableHighAccuracy: true,
                        timeout: 5000,
                        maximumAge: 0
                    }
                );
            }
        }

        tryGetLocation();
    }
}
