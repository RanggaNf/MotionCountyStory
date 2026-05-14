// src/js/views-counter.js
// View Counter Module
import { ref, onValue, increment, update, get, set } from "https://www.gstatic.com/firebasejs/10.6.0/firebase-database.js";
import { logEvent } from "https://www.gstatic.com/firebasejs/10.6.0/firebase-analytics.js";

// Import from firebase-config.js
import { rtdb, analytics } from '../config/firebase-config.js';

const DEBUG = true;
const viewedChapters = new Set();

export async function incrementViewCount(chapterId = 'total') {
    try {
        if (viewedChapters.has(chapterId)) {
            if (DEBUG) console.log(`Chapter ${chapterId} already viewed in this session`);
            return true;
        }

        const viewsRef = ref(rtdb, `views/${chapterId}`);
        const snapshot = await get(viewsRef);
        
        if (!snapshot.exists()) {
            // First view - set to 1
            await set(viewsRef, {
                count: 1,
                lastViewed: new Date().toISOString()
            });
            if (DEBUG) console.log(`Created view count for ${chapterId}: 1`);
        } else {
            // Increment by 1 using increment() function
            // Rules: only allow count = current_count + 1
            await update(viewsRef, {
                count: increment(1),
                lastViewed: new Date().toISOString()
            });
            if (DEBUG) console.log(`Incremented view count for ${chapterId}`);
        }

        viewedChapters.add(chapterId);

        logEvent(analytics, 'story_view', {
            chapter_id: chapterId,
            view_type: chapterId === 'total' ? 'landing_page' : 'chapter'
        });
        
        return true;
    } catch (error) {
        console.error('Error incrementing view count:', error);
        // Don't fail - just log the error
        // User can still read the story
        return false;
    }
}

export function getViewCount(chapterId = 'total', callback) {
    const viewsRef = ref(rtdb, `views/${chapterId}`);
    
    onValue(viewsRef, (snapshot) => {
        const data = snapshot.val() || { count: 0 };
        if (callback) {
            callback(data.count);
        }
        
        const viewsElement = document.getElementById(`views-${chapterId}`);
        if (viewsElement) {
            const countElement = viewsElement.querySelector('.count');
            if (countElement) {
                countElement.textContent = formatViewCount(data.count);
            }
        }
    });
}

export function displayViewCount(elementId, chapterId = 'total') {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    getViewCount(chapterId, (count) => {
        element.textContent = formatViewCount(count);
    });
}

function formatViewCount(count) {
    if (count >= 1000000) {
        return (count / 1000000).toFixed(1) + 'M';
    }
    if (count >= 1000) {
        return (count / 1000).toFixed(1) + 'K';
    }
    return count.toString();
}
