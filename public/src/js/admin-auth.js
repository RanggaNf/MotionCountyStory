// admin-auth.js - Admin Authentication Guard
import { getAuth, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-auth.js';
import { app } from '../config/firebase-config.js';

const auth = getAuth(app);

// Check if user is logged in when admin page loads
onAuthStateChanged(auth, (user) => {
    if (!user) {
        // User tidak login, redirect ke login page
        console.log('User tidak login, redirect ke login page');
        window.location.href = '/login.html';
    } else {
        // User sudah login, tampilkan admin panel
        console.log('User sudah login:', user.email);
        document.body.style.display = 'block';
    }
});

// Logout function
window.logout = async function() {
    try {
        await signOut(auth);
        console.log('User logged out');
        window.location.href = '/login.html';
    } catch (error) {
        console.error('Error logging out:', error);
        alert('Error saat logout: ' + error.message);
    }
};
