// src/config/firebase-config.js
// Firebase Configuration Module
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { getDatabase } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-database.js';
// import { getAnalytics } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-analytics.js';

// Your web app's Firebase configuration
export const firebaseConfig = {
    apiKey: "AIzaSyAXojZUY-vDGJwW-83q_c2Ud5BYGkfv5Q0",
    authDomain: "motioncountystory.firebaseapp.com",
    projectId: "motioncountystory",
    storageBucket: "motioncountystory.firebasestorage.app",
    messagingSenderId: "749194947826",
    appId: "1:749194947826:web:ba16a081c17a2070e4746b",
    measurementId: "G-T8HMYS4C7Q",
    databaseURL: "https://motioncountystory-default-rtdb.firebaseio.com"
};

// Initialize Firebase
// Initialize app only if one doesn't already exist. This prevents "app/duplicate-app" when
// multiple scripts try to initialize Firebase with the same or different configs.
export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const rtdb = getDatabase(app);
// export const analytics = getAnalytics(app);  // Disabled - not needed, causes API key validation error
