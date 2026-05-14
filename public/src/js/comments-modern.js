// Modern Comment Handler
// Clean, simple, and modern UI/UX

import { db } from '../config/firebase-config.js';
import { collection, addDoc, serverTimestamp, query, orderBy, getDocs, limit } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { checkIPAndValidateComment } from './ip-blocker.js';

// Global state
let allComments = [];
let isShowingAll = false;

// ============ UTILITY FUNCTIONS ============

function escapeHtml(str) {
    if (typeof str !== 'string') return str;
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function detectSpamPattern(message) {
    const lowerMsg = message.toLowerCase();
    
    // 0. Detect encoding attempts (BASE64, Hex escapes)
    // BASE64 pattern: typically long strings with only alphanumeric + /+= chars
    if (/^[A-Za-z0-9+/]{20,}={0,2}$/.test(message.trim())) {
        try {
            const decoded = atob(message.trim());
            // If it decodes and contains HTML tags, it's spam
            if (/<[a-z]/i.test(decoded) || /style\s*=|on\w+\s*=/i.test(decoded)) {
                return { isSpam: true, reason: '⚠️ Komentar mengandung konten yang di-encode (kemungkinan HTML/script)' };
            }
        } catch (e) {
            // Not valid base64, continue checking
        }
    }
    
    // Hex escape sequences: \x3c = <, \x3e = >
    if (/\\x[0-9a-f]{2}/i.test(message)) {
        return { isSpam: true, reason: '⚠️ Komentar mengandung hex escape sequences - tidak diperbolehkan' };
    }
    
    // Unicode escape sequences: \u003c = <, \u003e = >
    if (/\\u[0-9a-f]{4}/i.test(message)) {
        return { isSpam: true, reason: '⚠️ Komentar mengandung unicode escape sequences - tidak diperbolehkan' };
    }
    
    // 1. HTML/XML Tags - Block ANY HTML tag attempt (div, img, style, etc)
    if (/<[a-z]/i.test(message) || /<\/[a-z]/i.test(message)) {
        return { isSpam: true, reason: '⚠️ Komentar mengandung tag HTML - tidak diperbolehkan' };
    }
    
    // 2. HTML Attributes with special values
    const htmlAttrPatterns = [
        /style\s*=|class\s*=|id\s*=/i,
        /on\w+\s*=/i,  // Any event handler: onclick, onerror, onload, etc
        /javascript:/i
    ];
    
    for (let pattern of htmlAttrPatterns) {
        if (pattern.test(message)) {
            return { isSpam: true, reason: '⚠️ Komentar mengandung atribut HTML/event handler berbahaya' };
        }
    }
    
    // 3. SQL Injection patterns
    const sqlPatterns = [
        /(\bunion\b.*\bselect\b|\bselect\b.*\bfrom\b|\bdrop\s+table\b|\binsert\s+into\b|\bdelete\s+from\b)/i,
        /(;.*--|\/\*|\*\/|--\s+)/i
    ];
    
    for (let pattern of sqlPatterns) {
        if (pattern.test(message)) {
            return { isSpam: true, reason: '⚠️ Pesan mengandung pola injeksi SQL' };
        }
    }
    
    // 4. Code execution attempts
    if (/(eval\(|exec\(|system\(|alert\(|confirm\()/i.test(message)) {
        return { isSpam: true, reason: '⚠️ Pesan mengandung percobaan eksekusi kode' };
    }
    
    // 5. Image URLs (detect img URLs with picsum, unsplash, imgur, etc)
    const imageUrlPatterns = [
        /picsum\.photos/i,
        /unsplash\.com/i,
        /imgur\.com/i,
        /cloudinary/i,
        /\.(jpg|jpeg|png|gif|webp|svg)\s*["\']?\s*[)}\]]/i
    ];
    
    for (let pattern of imageUrlPatterns) {
        if (pattern.test(message)) {
            return { isSpam: true, reason: '⚠️ Komentar mengandung link gambar/media - tidak diperbolehkan' };
        }
    }
    
    // 6. URL spam with keywords
    const urlMatches = message.match(/https?:\/\/|www\./gi);
    if (urlMatches && urlMatches.length > 0) {
        // Block ANY URL in message (stricter)
        return { isSpam: true, reason: '⚠️ Komentar tidak boleh mengandung link/URL' };
    }
    
    // 7. Repeating characters (more than 8 in a row)
    if (/(.)\1{8,}/.test(message)) {
        return { isSpam: true, reason: '⚠️ Terlalu banyak karakter berulang' };
    }
    
    // 8. Minimum message length
    if (message.trim().length < 5) {
        return { isSpam: true, reason: '⚠️ Pesan terlalu pendek (min 5 karakter)' };
    }
    
    return { isSpam: false };
}

// Validate if createdAt date is legitimate (not from future or suspicious format)
function isValidCommentDate(createdAtStr) {
    if (!createdAtStr || typeof createdAtStr !== 'string') {
        return false;
    }
    
    // Expected format: "20 November 2025 pukul 19.19" (Indonesian date format)
    // Alternative: "20/11/2025, 19.27.32" (short format)
    
    const now = new Date();
    const currentYear = now.getFullYear();
    
    // Check for year in future - reject if year is > current year
    if (/\b(202[6-9]|203\d)\b/.test(createdAtStr)) {
        return false; // Year in future
    }
    
    // Check for invalid/suspicious date patterns
    // If year is not 2024 or 2025, it's suspicious
    if (!/\b(2024|2025)\b/.test(createdAtStr)) {
        return false;
    }
    
    // Basic sanity check - comment should be created within last 30 days
    // If it's dated before October 2025, might be suspiciously old
    if (/\b(January|February|March|April|May|June|July|August|September)\s+2025/i.test(createdAtStr)) {
        // Allow old comments from 2025 start
        return true;
    }
    
    return true;
}

// ============ COMMENT LOADING ============

async function loadAllComments() {
    try {
        const q = query(collection(db, 'comments'), orderBy('timestamp', 'desc'), limit(500));
        const snapshot = await getDocs(q);
        
        const comments = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            
            // Validasi field
            if (data.name && data.message && data.createdAt) {
                // Skip jika adalah injection attempt
                if (data.is_injection_attempt === true) {
                    return;
                }
                
                // Validate date format - reject suspicious dates
                if (!isValidCommentDate(data.createdAt)) {
                    console.log(`🚫 Suspicious date detected, filtering comment: ${data.createdAt}`);
                    return;
                }
                
                // Filter spam menggunakan deteksi pattern yang sama
                const spamCheck = detectSpamPattern(data.message);
                if (spamCheck.isSpam) {
                    console.log(`🚫 Spam comment filtered from display: ${data.message.substring(0, 50)}`);
                    return; // Skip spam comments
                }
                
                comments.push({
                    name: data.name,
                    message: data.message,
                    date: data.createdAt,
                    timestamp: data.timestamp || 0 // Untuk sorting
                });
            }
        });
        
        // Sort by timestamp (terbaru di atas) - handle kedua format lama dan baru
        comments.sort((a, b) => {
            // Convert Firestore timestamp ke milliseconds jika ada
            let timeA = a.timestamp && a.timestamp.toMillis ? a.timestamp.toMillis() : (a.timestamp || 0);
            let timeB = b.timestamp && b.timestamp.toMillis ? b.timestamp.toMillis() : (b.timestamp || 0);
            
            // Jika timestamp tidak valid, gunakan 0 (akan masuk ke bawah)
            timeA = typeof timeA === 'number' ? timeA : 0;
            timeB = typeof timeB === 'number' ? timeB : 0;
            
            return timeB - timeA; // DESC order (terbaru di atas)
        });
        
        allComments = comments;
        console.log(`✅ Loaded ${comments.length} comments (sorted by timestamp DESC)`);
        return comments;
    } catch (error) {
        console.error('Error loading comments:', error);
        return [];
    }
}

// ============ COMMENT DISPLAY ============

function displayComments() {
    const commentsList = document.getElementById('commentsModernList');
    const seeMoreBtn = document.getElementById('commentsSeemoreBtn');
    const emptyState = document.getElementById('commentsEmptyState');
    
    if (!commentsList) {
        console.error('❌ commentsModernList not found');
        return;
    }
    
    commentsList.innerHTML = '';
    
    // allComments sudah di-sort DESC (terbaru di atas)
    // Ambil 4 terbaru jika tidak show all, atau semua jika show all
    const toDisplay = isShowingAll ? allComments : allComments.slice(0, 4);
    
    if (toDisplay.length === 0) {
        if (emptyState) {
            emptyState.style.display = 'block';
        }
        commentsList.style.display = 'none';
    } else {
        if (emptyState) {
            emptyState.style.display = 'none';
        }
        commentsList.style.display = 'grid';
        
        // Display dengan urutan terbaru paling atas (sudah di-sort di loadAllComments)
        toDisplay.forEach(comment => {
            const div = document.createElement('div');
            div.className = 'comment-item';
            
            div.innerHTML = `
                <div class="comment-header">
                    <div class="comment-author">${escapeHtml(comment.name)}</div>
                    <div class="comment-date">${comment.date}</div>
                </div>
                <div class="comment-text">${escapeHtml(comment.message).replace(/\n/g, '<br>')}</div>
            `;
            
            commentsList.appendChild(div);
        });
    }
    
    // Update button
    if (seeMoreBtn) {
        if (allComments.length > 4) {
            seeMoreBtn.style.display = 'block';
            if (isShowingAll) {
                seeMoreBtn.textContent = '📖 Tampilkan Lebih Sedikit (4 Terbaru)';
                seeMoreBtn.classList.add('hidden-state');
            } else {
                seeMoreBtn.textContent = `📖 Lihat Semua Komentar (${allComments.length})`;
                seeMoreBtn.classList.remove('hidden-state');
            }
        } else {
            seeMoreBtn.style.display = 'none';
        }
    }
}

// ============ COMMENT SUBMISSION ============

async function submitNewComment(name, message) {
    // Validate name
    const nameWords = name.trim().split(/\s+/).filter(w => w.length > 0);
    if (nameWords.length > 2) {
        throw new Error('Nama maksimal 2 kata');
    }
    if (name.trim().length < 2) {
        throw new Error('Nama minimal 2 karakter');
    }
    
    // Validate message
    if (message.trim().length < 5) {
        throw new Error('Komentar minimal 5 karakter');
    }
    
    // Check spam
    const spamCheck = detectSpamPattern(message);
    if (spamCheck.isSpam) {
        throw new Error(spamCheck.reason);
    }
    
    // Get IP check
    const commentData = {
        name: name.trim(),
        message: message.trim(),
        timestamp: serverTimestamp(),
        createdAt: new Date().toLocaleDateString('id-ID', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    };
    
    const ipCheckResult = await checkIPAndValidateComment(commentData);
    if (!ipCheckResult.allowed) {
        throw new Error(ipCheckResult.message);
    }
    
    // Submit
    const finalData = {
        ...commentData,
        user_ip: ipCheckResult.ip || 'UNKNOWN',
        ip_check_timestamp: new Date().toISOString(),
        is_injection_attempt: false,
        injection_attempt_number: null,
        payload_sample: null
    };
    
    const result = await addDoc(collection(db, 'comments'), finalData);
    console.log('✅ Comment added:', result.id);
    return result.id;
}

// ============ SHOW MESSAGE ============

function showMessage(messageEl, text, isSuccess = true) {
    if (!messageEl) return;
    
    messageEl.textContent = text;
    messageEl.className = `comment-message ${isSuccess ? 'success' : 'error'}`;
    messageEl.style.display = 'block';
    
    // Auto-hide after 4 seconds
    setTimeout(() => {
        messageEl.style.display = 'none';
    }, 4000);
}

// ============ INITIALIZATION ============

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🔄 Initializing modern comments...');
    
    // Load comments
    await loadAllComments();
    displayComments();
    
    // ===== FORM SUBMISSION =====
    const commentForm = document.getElementById('commentsModernForm');
    if (commentForm) {
        commentForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const nameInput = document.getElementById('commentsModernName');
            const messageInput = document.getElementById('commentsModernMessage');
            const messageEl = document.getElementById('commentsModernMessage_result');
            const submitBtn = commentForm.querySelector('button[type="submit"]');
            
            if (!nameInput || !messageInput || !submitBtn) return;
            
            const name = nameInput.value.trim();
            const message = messageInput.value.trim();
            
            // Validation
            if (!name) {
                showMessage(messageEl, '❌ Nama tidak boleh kosong', false);
                return;
            }
            
            if (!message) {
                showMessage(messageEl, '❌ Komentar tidak boleh kosong', false);
                return;
            }
            
            submitBtn.disabled = true;
            submitBtn.textContent = '⏳ Mengirim...';
            
            try {
                await submitNewComment(name, message);
                showMessage(messageEl, '✅ Komentar berhasil dikirim!', true);
                
                nameInput.value = '';
                messageInput.value = '';
                
                // Reload comments
                await loadAllComments();
                isShowingAll = false;
                displayComments();
                
            } catch (error) {
                console.error('Error:', error);
                let msg = error.message;
                if (error.message.includes('quota')) {
                    msg = 'Quota Firebase penuh. Coba lagi dalam 1-2 jam';
                }
                showMessage(messageEl, `❌ ${msg}`, false);
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = '📤 Kirim Komentar';
            }
        });
    }
    
    // ===== SEE MORE BUTTON =====
    const seeMoreBtn = document.getElementById('commentsSeemoreBtn');
    if (seeMoreBtn) {
        seeMoreBtn.addEventListener('click', () => {
            isShowingAll = !isShowingAll;
            displayComments();
        });
    }
});

// ============ EXPORTS ============

export async function loadComments(showAll = false) {
    isShowingAll = showAll;
    await loadAllComments();
    
    const toDisplay = isShowingAll ? allComments : allComments.slice(0, 4);
    return {
        comments: toDisplay,
        totalComments: allComments.length,
        isShowingAll: isShowingAll
    };
}

export async function submitComment(name, message) {
    await submitNewComment(name, message);
    await loadAllComments();
    return {
        comments: allComments.slice(0, 4),
        totalComments: allComments.length,
        isShowingAll: false
    };
}
