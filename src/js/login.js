// login.js - Admin Login Handler
import { getAuth, signInWithEmailAndPassword } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-auth.js';
import { app } from '../config/firebase-config.js';
import { logLoginAttempt, isEmailWhitelisted, getDeviceInfo } from './admin-utils.js';

const auth = getAuth(app);
const loginButton = document.getElementById('loginButton');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const errorMessage = document.getElementById('error-message');

loginButton.addEventListener('click', async function(e) {
    e.preventDefault();
    
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    
    // Validasi input
    if (!email || !password) {
        errorMessage.textContent = '❌ Silakan masukkan email dan password';
        errorMessage.style.display = 'block';
        return;
    }
    
    // Disable button dan show loading state
    loginButton.disabled = true;
    loginButton.textContent = '⏳ Sedang masuk...';
    errorMessage.style.display = 'none';
    
    try {
        // Check whitelist first
        const isWhitelisted = await isEmailWhitelisted(email);
        if (!isWhitelisted) {
            errorMessage.textContent = '❌ Email tidak terotorisasi untuk akses admin';
            errorMessage.style.color = '#ff6b6b';
            errorMessage.style.display = 'block';
            loginButton.disabled = false;
            loginButton.textContent = 'Masuk ke Panel Admin';
            
            // Log unauthorized attempt
            await logLoginAttempt(email, false);
            return;
        }
        
        // Login dengan Firebase Authentication
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        console.log('Login berhasil:', userCredential.user.email);
        
        // Log successful login dengan IP
        await logLoginAttempt(email, true);
        const deviceInfo = getDeviceInfo();
        console.log('Device Info:', deviceInfo);
        
        // Redirect ke admin panel
        errorMessage.textContent = '✓ Login berhasil! Mengalihkan...';
        errorMessage.style.color = '#d4af37';
        errorMessage.style.display = 'block';
        
        setTimeout(() => {
            window.location.href = '/admin.html';
        }, 1000);
        
    } catch (error) {
        console.error('Login error:', error);
        loginButton.disabled = false;
        loginButton.textContent = 'Masuk ke Panel Admin';
        
        // Log failed attempt
        await logLoginAttempt(email, false);
        
        // Tampilkan error message yang sesuai
        let errorText = '';
        switch(error.code) {
            case 'auth/invalid-email':
                errorText = '❌ Format email tidak valid';
                break;
            case 'auth/user-not-found':
                errorText = '❌ Email tidak terdaftar';
                break;
            case 'auth/wrong-password':
                errorText = '❌ Password salah';
                break;
            case 'auth/invalid-credential':
                errorText = '❌ Email atau password salah';
                break;
            case 'auth/too-many-requests':
                errorText = '❌ Terlalu banyak percobaan login. Coba lagi nanti';
                break;
            default:
                errorText = '❌ Error: ' + error.message;
        }
        
        errorMessage.textContent = errorText;
        errorMessage.style.color = '#ff6b6b';
        errorMessage.style.display = 'block';
    }
});

// Allow Enter key to submit
passwordInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        loginButton.click();
    }
});

emailInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        loginButton.click();
    }
});
