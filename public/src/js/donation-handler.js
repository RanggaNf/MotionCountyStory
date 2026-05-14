import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-app.js';
import { getFirestore, collection, getDocs, addDoc } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { firebaseConfig } from '../config/firebase-config.js';

// Initialize Firebase
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app);

/**
 * Get total donations from Firestore
 * @returns {Promise<number>} Total donation amount
 */
export async function getTotalDonations() {
    try {
        const donationsRef = collection(db, 'donations');
        const snapshot = await getDocs(donationsRef);
        
        let total = 0;
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.amount && typeof data.amount === 'number') {
                total += data.amount;
            }
        });
        
        return total;
    } catch (error) {
        console.error('Error getting total donations:', error);
        return 0;
    }
}

/**
 * Get top donors from Firestore
 * @param {number} limitCount - Number of top donors to fetch
 * @returns {Promise<Array>} Array of top donors with their total donations
 */
export async function getTopDonors(limitCount = 6) {
    try {
        const donationsRef = collection(db, 'donations');
        const snapshot = await getDocs(donationsRef);
        
        // Group donations by name and sum them
        const donorMap = new Map();
        
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.name && data.amount && typeof data.amount === 'number') {
                const name = data.name;
                
                if (donorMap.has(name)) {
                    const existing = donorMap.get(name);
                    existing.amount += data.amount;
                    existing.donationCount += 1;
                } else {
                    donorMap.set(name, {
                        name: name,
                        amount: data.amount,
                        donationCount: 1
                    });
                }
            }
        });
        
        // Convert to array and sort by amount (descending)
        const donors = Array.from(donorMap.values())
            .sort((a, b) => b.amount - a.amount)
            .slice(0, limitCount);
        
        return donors;
    } catch (error) {
        console.error('Error getting top donors:', error);
        return [];
    }
}

/**
 * Format currency to Indonesian Rupiah format
 * @param {number} amount - Amount to format
 * @returns {string} Formatted currency string
 */
export function formatCurrency(amount) {
    if (typeof amount !== 'number') {
        return 'Rp 0';
    }
    
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

/**
 * Save donation to Firestore
 * @param {Object} donationData - Donation data object
 * @returns {Promise<boolean>} Success status
 */
export async function saveDonation(donationData) {
    try {
        const donationsRef = collection(db, 'donations');
        const newDonation = {
            name: donationData.name || 'Anonymous',
            amount: donationData.amount || 0,
            createdAt: new Date().toISOString(),
            timestamp: new Date(),
            message: donationData.message || ''
        };
        
        // Add document to collection
        await addDoc(donationsRef, newDonation);
        return true;
    } catch (error) {
        console.error('Error saving donation:', error);
        return false;
    }
}

/**
 * Submit a donation (alias for saveDonation)
 * @param {string} name - Donor name
 * @param {number} amount - Donation amount
 * @param {string} message - Optional donation message
 * @returns {Promise<boolean>} Success status
 */
export async function submitDonation(name, amount, message = '') {
    return saveDonation({
        name,
        amount,
        message
    });
}

/**
 * Get all donations with detailed information
 * @returns {Promise<Array>} Array of all donations
 */
export async function getAllDonations() {
    try {
        const donationsRef = collection(db, 'donations');
        const snapshot = await getDocs(donationsRef);
        
        const donations = [];
        snapshot.forEach(doc => {
            donations.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        return donations;
    } catch (error) {
        console.error('Error getting all donations:', error);
        return [];
    }
}

/**
 * Get all donations (alias for getAllDonations)
 * @returns {Promise<Array>} Array of all donations
 */
export async function getDonations() {
    return getAllDonations();
}

/**
 * Get donation statistics
 * @returns {Promise<Object>} Statistics object with totalAmount, donationCount, uniqueDonors, averageAmount
 */
export async function getDonationStats() {
    try {
        const donationsRef = collection(db, 'donations');
        const snapshot = await getDocs(donationsRef);
        
        let totalAmount = 0;
        let donationCount = 0;
        const uniqueDonorsSet = new Set();
        
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.amount && typeof data.amount === 'number') {
                totalAmount += data.amount;
                donationCount += 1;
            }
            if (data.name) {
                uniqueDonorsSet.add(data.name);
            }
        });
        
        const uniqueDonors = uniqueDonorsSet.size;
        const averageAmount = donationCount > 0 ? totalAmount / donationCount : 0;
        
        return {
            totalAmount,
            donationCount,
            uniqueDonors,
            averageAmount
        };
    } catch (error) {
        console.error('Error getting donation stats:', error);
        return {
            totalAmount: 0,
            donationCount: 0,
            uniqueDonors: 0,
            averageAmount: 0
        };
    }
}
