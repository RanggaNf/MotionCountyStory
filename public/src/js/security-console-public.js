/**
 * Real Security Console Warning - PUBLIC PAGES
 * Menampilkan data asli tapi lebih simple: IP dan timezone saja
 */

export async function initPublicSecurityConsole() {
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

    // Get Browser Info
    function getBrowserInfo() {
        return {
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        };
    }

    // Display console warning
    async function displayWarning() {
        const styles = {
            success: 'color: #81c784; font-weight: bold; font-size: 13px;',
            info: 'color: #64b5f6; font-size: 12px;',
            warning: 'color: #ffb74d; font-weight: bold; font-size: 12px;'
        };

        console.clear();
        
        // Header
        console.log('%c🔒 Motion County Story - Security System Active', styles.success);
        console.log('');

        // Get data
        const ip = await getIP();
        const browser = getBrowserInfo();

        // Display info
        console.log('%c📡 System Information:', styles.warning);
        console.log(`%c   IP: %c${ip}`, styles.info, styles.success);
        console.log(`%c   Timezone: %c${browser.timezone}`, styles.info, styles.success);
        console.log('');

        // Final message
        console.log('%c✓ All requests are monitored and logged', styles.info);
        console.log('%c✓ Suspicious activity will be blocked', styles.info);
    }

    displayWarning();
}
