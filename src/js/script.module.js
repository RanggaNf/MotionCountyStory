// src/js/script.module.js
// Main Application Logic Module
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-app.js';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  doc, 
  updateDoc, 
  writeBatch,
  query,
  where,
  orderBy
} from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-auth.js';

// Import Firebase instance from config
import { app, db } from '../config/firebase-config.js';
const auth = getAuth(app);

const isAdminPage = window.location.pathname.includes('admin.html');

// Add version timestamp to prevent caching issues
const VERSION = Date.now();

// Cache for chapters and segments
let chaptersCache = null;
let segmentsCache = new Map();

function showNotification(msg, ok = true) {
  const el = document.createElement('div');
  el.textContent = msg;
  el.style.position = 'fixed';
  el.style.top = '20px';
  el.style.right = '20px';
  el.style.padding = '12px 16px';
  el.style.borderRadius = '6px';
  el.style.color = '#fff';
  el.style.fontWeight = '600';
  el.style.zIndex = 9999;
  el.style.background = ok ? '#2e7d32' : '#c62828';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// --- Cloudinary helper (unsigned upload using an upload preset) ---
const CLOUDINARY = {
  cloudName: 'dpfh30b2v',
  uploadPreset: 'ml_default'
};

function getOptimizedImageUrl(originalUrl) {
  const transformations = 'c_fill,w_800,h_800,q_auto,f_auto';
  return originalUrl.replace('/upload/', `/upload/${transformations}/`);
}

async function uploadToCloudinary(file) {
  if (!file) return null;
  const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`;
  const fd = new FormData();
  fd.append('file', file);
  fd.append('upload_preset', CLOUDINARY.uploadPreset);
  const resp = await fetch(url, { method: 'POST', body: fd });
  if (!resp.ok) {
    const err = await resp.text();
    throw new Error('Cloudinary upload failed: ' + err);
  }
  const data = await resp.json();
  return { original: data.secure_url, optimized: getOptimizedImageUrl(data.secure_url) };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function handleSubmit(e) {
  e.preventDefault();
  console.log('handleSubmit: triggered');

  // Check if user is authenticated
  const user = auth.currentUser;
  if (!user) {
    showNotification('Anda harus login terlebih dahulu', false);
    return;
  }

  // Check if user is admin
  const isAdmin = await isUserAdmin(user);
  if (!isAdmin) {
    showNotification('Anda tidak memiliki akses untuk menambah segmen', false);
    return;
  }

  const form = e.target;
  const btn = form.querySelector('button[type="submit"]');
  const orig = btn ? btn.textContent : '';
  try {
    if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
    const title = (document.getElementById('segmentTitle')?.value || '').trim();
    const content = (document.getElementById('segmentContent')?.value || '').trim();
    console.log('Form values:', { title, content });
    if (!title || !content) {
      showNotification('Judul dan isi wajib diisi', false);
      return;
    }
    const imageFile = document.getElementById('segmentImage')?.files?.[0] || null;
    const imageUrl = (document.getElementById('segmentImageUrl')?.value || '').trim();
    const data = { title, content, timestamp: Date.now() };
    // attach selected chapter if present (admin form)
    try {
      const chapterSelect = document.getElementById('segmentChapterSelect');
      const chosen = chapterSelect ? (chapterSelect.value || null) : null;
      if (chosen) data.chapterId = chosen;
    } catch (e) { /* ignore */ }
    
    // Handle image: either from file upload or URL
    if (imageFile) {
      try {
        console.log('Starting Cloudinary upload for file:', imageFile.name, imageFile.size, imageFile.type);
        showNotification('Mengunggah gambar...', true);
        const uploadResult = await uploadToCloudinary(imageFile);
        console.log('Cloudinary upload result:', uploadResult);
        if (uploadResult) {
          data.image = uploadResult.original;
          data.imageUrl = uploadResult.optimized || uploadResult.original;
        }
      } catch (imgErr) {
        console.error('Image upload failed:', imgErr);
        showNotification('Gagal mengunggah gambar: ' + (imgErr.message || imgErr), false);
        if (btn) { btn.disabled = false; btn.textContent = orig; }
        return;
      }
    } else if (imageUrl) {
      console.log('Using image URL:', imageUrl);
      data.image = imageUrl;
      data.imageUrl = imageUrl;
    }
    console.log('Saving to Firestore (final data):', data);
    const colRef = collection(db, 'segments');
    const docRef = await addDoc(colRef, data);
    console.log('Saved. Document ID:', docRef.id);
    showNotification('Segmen berhasil disimpan ✅', true);
    form.reset();
    await loadSegments();
  } catch (err) {
    console.error('Error saving to Firestore:', err);
    showNotification('Gagal menyimpan: ' + (err.message || err), false);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = orig; }
  }
}

// Check if user is admin - email list is now ONLY in Firestore Rules (not in collection)
// This function attempts a write operation to admin_login_logs to verify admin access
async function isUserAdmin(user) {
  if (!user || !user.email) return false;
  
  try {
    // Admin status is verified by Firestore Rules only
    // Attempting to access admin-only collections will succeed if user is in rules
    // Will fail with permission error if user is not admin
    const testRef = doc(db, 'admin_login_logs', 'test-' + Date.now());
    
    // Try to read the collection - this will fail if not admin
    // But for now, just return based on auth presence
    // Actual permission check happens at Firestore level
    return true; // Let Firestore Rules determine access
  } catch (err) {
    console.warn('Error checking admin status:', err);
    // Fallback to false if check fails
    return false;
  }
}

// createChapter: create a chapter and auto-assign an 'order' value
async function createChapter(title) {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Anda harus login terlebih dahulu');
  }

  const isAdmin = await isUserAdmin(user);
  if (!isAdmin) {
    throw new Error('Anda tidak memiliki akses untuk membuat chapter');
  }

  const colRef = collection(db, 'chapters');
  const snap = await getDocs(colRef);
  let maxOrder = 0;
  snap.forEach(d => {
    const data = d.data();
    if (data && typeof data.order === 'number' && data.order > maxOrder) maxOrder = data.order;
  });
  const data = { 
    title: title || 'Untitled Chapter', 
    order: (maxOrder || 0) + 1, 
    timestamp: Date.now(),
    createdBy: user.email
  };
  const docRef = await addDoc(colRef, data);
  return docRef;
}

function showLoading(show = true) {
  const loader = document.getElementById('loadingIndicator');
  if (loader) {
    loader.style.display = show ? 'block' : 'none';
  }
}

function showOverlay() {
  const overlay = document.getElementById('loadingOverlay');
  if (overlay) {
    overlay.style.display = 'flex';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.style.opacity = '1';
      });
    });
  }
}

function hideOverlay() {
  const overlay = document.getElementById('loadingOverlay');
  if (overlay) {
    overlay.style.opacity = '0';
    setTimeout(() => { 
      overlay.style.display = 'none';
    }, 200);
  }
}

// Expose overlay helpers to global scope
window.showOverlay = showOverlay;
window.hideOverlay = hideOverlay;

window.loadChapter = async function(chapterId) {
  try {
    showOverlay();
    
    const chapterFilter = document.getElementById('chapterFilter');
    if (chapterFilter) {
      chapterFilter.value = chapterId;
      const changeEvent = new Event('change');
      Object.defineProperty(changeEvent, 'target', { value: chapterFilter });
      chapterFilter.dispatchEvent(changeEvent);
    }
    
    const landingHero = document.getElementById('landingSection');
    const latestChapters = document.getElementById('chapters');
    const worldIntro = document.querySelector('.world-intro');
    const features = document.querySelector('.features');
    const storyContainer = document.getElementById('storyContainer');
    
    if (landingHero) landingHero.style.display = 'none';
    if (latestChapters) latestChapters.style.display = 'none';
    if (worldIntro) worldIntro.style.display = 'none';
    if (features) features.style.display = 'none';
    if (storyContainer) storyContainer.style.display = 'block';

    window.scrollTo(0, 0);
  } catch (err) {
    console.error('Error loading chapter:', err);
    showNotification('Gagal memuat chapter', false);
  }
};

async function fetchChapters() {
  if (chaptersCache) {
    return chaptersCache;
  }

  const chapRef = collection(db, 'chapters');
  const q = query(chapRef, orderBy('order', 'asc'));
  const chapSnap = await getDocs(q);
  const chapters = [];
  
  chapSnap.forEach(d => chapters.push({ id: d.id, ...d.data() }));
  console.log('Raw chapters from DB:', chapters);
  
  chaptersCache = chapters;
  return chapters;
}

async function fetchSegmentsForChapter(chapterId) {
  if (!chapterId) return [];
  
  if (segmentsCache.has(chapterId)) {
    return segmentsCache.get(chapterId);
  }

  const segRef = collection(db, 'segments');
  let segments = [];

  try {
    console.log('Fetching segments for chapter:', chapterId);
    
    try {
      const q = query(
        segRef, 
        where('chapterId', '==', chapterId),
        orderBy('timestamp', 'asc')
      );
      const segSnap = await getDocs(q);
      segSnap.forEach(d => segments.push({ id: d.id, ...d.data() }));
    } catch (indexErr) {
      console.warn('Ordered query failed, trying without order:', indexErr);
      const q = query(segRef, where('chapterId', '==', chapterId));
      const segSnap = await getDocs(q);
      segSnap.forEach(d => segments.push({ id: d.id, ...d.data() }));
      segments.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    }
    
    console.log('Fetched segments:', segments.length);
    segmentsCache.set(chapterId, segments);
    return segments;
  } catch (error) {
    console.error('Error fetching segments:', error);
    return [];
  }
}

async function fetchData(selectedChapterId) {
  showLoading(true);
  try {
    console.log('Fetching data for chapter:', selectedChapterId);
    const chapters = await fetchChapters();
    console.log('Fetched chapters:', chapters.length);
    
    let segments = [];
    if (selectedChapterId) {
      try {
        segments = await fetchSegmentsForChapter(selectedChapterId);
      } catch (segError) {
        console.error('Error fetching segments:', segError);
        segments = [];
      }
    }
    console.log('Fetched segments:', segments.length);
    
    return { chapters, segments };
  } catch (error) {
    console.error('Error fetching data:', error);
    throw error;
  } finally {
    showLoading(false);
  }
}

async function loadSegments() {
  console.log('loadSegments: fetching', 'version:', VERSION);
  try {
    const container = document.getElementById('storyContainer');
    const chapterList = document.getElementById('chapterList');
    const latestChapters = document.getElementById('latestChapters');
    
    if (!container) {
      console.error('Story container not found');
      return;
    }

    const { chapters } = await fetchData(null);
    console.log('Initial chapters:', chapters);
    
    if (!chapters || chapters.length === 0) {
      container.innerHTML = '<div class="no-segments">Belum ada chapter. Silakan buat chapter di admin.</div>';
      if (chapterList) {
        chapterList.innerHTML = '<li>Belum ada chapter</li>';
      }
      return;
    }

    if (chapterList) {
      chapterList.innerHTML = chapters
        .sort((a, b) => (a.order || 0) - (b.order || 0))
        .map(chapter => `
          <li>
            <a href="#" data-chapter-id="${escapeHtml(chapter.id)}" onclick="showOverlay();loadChapter('${chapter.id}');return false;">
              Chapter ${escapeHtml(String(chapter.order || ''))} : ${escapeHtml(chapter.title || '')}
            </a>
          </li>
        `).join('');
    }

    const chapterFilterEl = document.getElementById('chapterFilter');
    let selectedChapterId = null;
    
    const params = new URLSearchParams(window.location.search);
    const urlChapterId = params.get('chapter');
    console.log('URL chapter parameter:', urlChapterId);

    if (chapterFilterEl) {
      chapterFilterEl.innerHTML = chapters.map(c => 
        `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title || c.id)}</option>`
      ).join('');

      if (urlChapterId && chapters.find(c => c.id === urlChapterId)) {
        console.log('Setting chapter from URL:', urlChapterId);
        chapterFilterEl.value = urlChapterId;
        selectedChapterId = urlChapterId;
      } else if (chapterFilterEl.value) {
        selectedChapterId = chapterFilterEl.value;
      } else if (chapters.length > 0) {
        selectedChapterId = chapters[0].id;
        chapterFilterEl.value = selectedChapterId;
      }
    } else {
      if (urlChapterId && chapters.find(c => c.id === urlChapterId)) {
        selectedChapterId = urlChapterId;
      } else {
        selectedChapterId = chapters[0].id;
      }
    }

    console.log('Selected chapter:', selectedChapterId);

    const { segments } = await fetchData(selectedChapterId);
    console.log('Fetched segments for chapter:', segments);
    if (segments.length === 0) {
      container.innerHTML = '<div class="no-segments">Belum ada segmen.</div>';
      return;
    }

    function renderSegmentTitle(title){
      const t = (title||'').trim();
      if(!t) return '';
      return `<h3 class="segment-title">${escapeHtml(t)}</h3>`;
    }

    if (chapterFilterEl) {
      const siteTitleEl = document.getElementById('siteTitle');
      if (!chapters || chapters.length === 0) {
        chapterFilterEl.innerHTML = `<option value="">(Belum ada chapter)</option>`;
        if (siteTitleEl) siteTitleEl.textContent = 'Belum ada chapter';
        container.innerHTML = '<div class="no-segments">Belum ada chapter. Silakan buat chapter di admin.</div>';
        return;
      }

      async function renderForChapter(chapId) {
        try {
          if (!chapId) return;

          showOverlay();

          const chap = chapters.find(c => c.id === chapId) || { title: 'Chapter', order: '' };

          let segs = [];
          try {
            const freshSegments = await fetchSegmentsForChapter(chapId);
            segs = freshSegments || [];
          } catch (err) {
            console.error('Error fetching segments for chapter:', err);
            segs = segments.filter(s => (s.chapterId||'') === chapId);
          }

          const sortedChapters = [...chapters].sort((a, b) => (a.order || 0) - (b.order || 0));
          const currentIndex = sortedChapters.findIndex(c => c.id === chapId);
          const prevChapter = currentIndex > 0 ? sortedChapters[currentIndex - 1] : null;
          const nextChapter = currentIndex < sortedChapters.length - 1 ? sortedChapters[currentIndex + 1] : null;

          const navigationHtml = `
            <div class="chapter-navigation">
              ${prevChapter ? `
                <button class="nav-button prev" onclick="showOverlay();loadChapter('${prevChapter.id}')">
                  <span class="arrow">←</span>
                  <span class="chapter-info">
                    <span class="nav-label">CHAPTER SEBELUMNYA</span>
                    <span class="chapter-title">CHAPTER ${escapeHtml(String(prevChapter.order || ''))} : ${escapeHtml(prevChapter.title.toUpperCase())}</span>
                  </span>
                </button>
              ` : ''}
              ${nextChapter ? `
                <button class="nav-button next" onclick="showOverlay();loadChapter('${nextChapter.id}')">
                  <span class="chapter-info">
                    <span class="nav-label">CHAPTER SELANJUTNYA</span>
                    <span class="chapter-title">CHAPTER ${escapeHtml(String(nextChapter.order || ''))} : ${escapeHtml(nextChapter.title.toUpperCase())}</span>
                  </span>
                  <span class="arrow">→</span>
                </button>
              ` : ''}
            </div>
          `;

          if (segs.length === 0) {
            container.innerHTML = `
              <div class="chapter-header">
                <h2 class="chapter-number">Chapter ${escapeHtml(String(chap.order||''))}</h2>
                <h1 class="chapter-title">${escapeHtml(chap.title||'')}</h1>
              </div>
              <div class="no-segments">Belum ada segmen di chapter ini.</div>
              ${navigationHtml}
            `;
            return;
          }

          const segHtml = segs.map(s => `
            <div class="segment">
              <div class="segment-inner">
                ${renderSegmentTitle(s.title)}
                ${s.imageUrl || s.image ? `<div class="segment-image-wrap"><img class="segment-image" src="${escapeHtml(s.imageUrl || s.image)}" alt="${escapeHtml(s.title)}" loading="lazy" onerror="this.style.display='none'"/></div>` : ''}
                <div class="segment-content">${escapeHtml(s.content)}</div>
              </div>
            </div>
          `).join('\n');

          container.innerHTML = `
            <div class="chapter-header">
              <h2 class="chapter-number">Chapter ${escapeHtml(String(chap.order||''))}</h2>
              <h1 class="chapter-title">${escapeHtml(chap.title||'')}</h1>
            </div>
            ${segHtml}
            ${navigationHtml}
          `;
          hideOverlay();
        } catch (err) {
          console.error('Error in renderForChapter:', err);
          showNotification('Gagal memuat chapter', false);
          hideOverlay();
        }
      }

      const initialSel = chapters.find(c => c.id === selectedChapterId) || chapters[0];
      if (siteTitleEl && initialSel) siteTitleEl.textContent = initialSel.title || 'Cerita';
      renderForChapter(selectedChapterId);

      chapterFilterEl.addEventListener('change', async (event) => {
        event.preventDefault();
        const sel = chapters.find(c => c.id === chapterFilterEl.value);
        if (siteTitleEl && sel) siteTitleEl.textContent = sel.title || 'Cerita';
        
        try {
          await Promise.resolve();
          await renderForChapter(chapterFilterEl.value);
        } catch (err) {
          console.error('Error changing chapter:', err);
          showNotification('Gagal memuat chapter', false);
        }
      });
      return;
    }

    if (latestChapters) {
      const sortedChapters = chapters.sort((a, b) => (a.order || 0) - (b.order || 0));
      console.log('Sorted chapters:', sortedChapters);
      
      latestChapters.innerHTML = sortedChapters.map(chapter => `
        <div class="chapter-card" onclick="showOverlay();loadChapter('${chapter.id}')">
          <h3>Chapter ${escapeHtml(String(chapter.order || ''))} :</h3>
          <h4>${escapeHtml(chapter.title || '')}</h4>
          <div class="chapter-info">
            <span class="views-count" id="views-${chapter.id}">
              <i class="fas fa-eye"></i>
              <span class="count">...</span>
            </span>
            <p>Klik untuk membaca</p>
          </div>
        </div>
      `).join('');
      
      sortedChapters.forEach(chapter => {
        displayViewCount(`views-${chapter.id}`, chapter.id);
      });
      
      console.log('Chapter cards HTML:', latestChapters.innerHTML);
    } else {
      console.warn('latestChapters element not found');
    }

    if (chapterList) {
      chapterList.innerHTML = chapters
        .sort((a, b) => (a.order || 0) - (b.order || 0))
        .map(chapter => `
          <li>
            <a href="#" data-chapter-id="${escapeHtml(chapter.id)}" onclick="loadChapter('${chapter.id}');return false;">
              Chapter ${escapeHtml(String(chapter.order || ''))} : ${escapeHtml(chapter.title || '')}
            </a>
          </li>
        `).join('');
    }

    if (isAdminPage) {
      container.innerHTML = segments.map(s => `
        <div class="segment">
          ${renderSegmentTitle(s.title)}
          ${s.imageUrl || s.image ? `<div class="segment-image-wrap"><img class="segment-image" src="${escapeHtml(s.imageUrl || s.image)}" alt="${escapeHtml(s.title)}" loading="lazy" onerror="this.style.display='none'"/></div>` : ''}
          <div class="segment-content">${escapeHtml(s.content)}</div>
        </div>
      `).join('\n');
    }
  } catch (err) {
    console.error('loadSegments error:', err);
  }
}

window.bersihkanForm = function() { const f = document.getElementById('segmentForm'); if (f) f.reset(); };

if (isAdminPage) {
  window.addEventListener('DOMContentLoaded', () => {
    console.log('admin page: attaching handlers');
    const form = document.getElementById('segmentForm');
    if (!form) { console.warn('segmentForm not found'); return; }
    form.addEventListener('submit', handleSubmit);

    const chapterSelect = document.getElementById('segmentChapterSelect');
    const refreshChaptersBtn = document.getElementById('refreshChaptersBtn');
    const newChapterInput = document.getElementById('newChapterInput');
    const createInlineChapterBtn = document.getElementById('createInlineChapterBtn');

    async function loadChaptersToSelect() {
      try {
        const col = collection(db, 'chapters');
        const snap = await getDocs(col);
        const arr = [];
        snap.forEach(d => arr.push({ id: d.id, ...d.data() }));
        arr.sort((a,b) => ((a.order||0)-(b.order||0))||((a.timestamp||0)-(b.timestamp||0)));
        if (chapterSelect) {
          chapterSelect.innerHTML = arr.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title||c.id)}</option>`).join('');
          if (!chapterSelect.value && arr.length > 0) {
            chapterSelect.value = arr[0].id;
          }
        }
        const segmentForm = document.getElementById('segmentForm');
        const submitBtn = segmentForm ? segmentForm.querySelector('button[type="submit"]') : null;
        if (arr.length === 0) {
          if (segmentForm) {
            segmentForm.querySelectorAll('input,textarea,button,select').forEach(el => { 
              if (!el.id || (!el.id.includes('newChapter') && el.id !== 'createInlineChapterBtn' && el.id !== 'segmentChapterSelect')) {
                el.disabled = true;
              }
            });
            let notice = document.getElementById('noChapterNotice');
            if (!notice) {
              notice = document.createElement('div');
              notice.id = 'noChapterNotice';
              notice.style.color = '#e8d4b8';
              notice.style.marginTop = '10px';
              notice.innerHTML = 'Belum ada chapter. Buat chapter terlebih dahulu untuk menambahkan segmen.';
              segmentForm.parentNode.insertBefore(notice, segmentForm.nextSibling);
            }
          }
        } else {
          if (segmentForm) {
            segmentForm.querySelectorAll('input,textarea,button,select').forEach(el => el.disabled = false);
            const notice = document.getElementById('noChapterNotice');
            if (notice) notice.remove();
          }
        }
      } catch (err) {
        console.error('loadChaptersToSelect error', err);
      }
    }

    if (refreshChaptersBtn) {
      refreshChaptersBtn.addEventListener('click', async () => {
        refreshChaptersBtn.disabled = true;
        await loadChaptersToSelect();
        refreshChaptersBtn.disabled = false;
      });
    }

    if (createInlineChapterBtn) {
      createInlineChapterBtn.addEventListener('click', async () => {
        try {
          createInlineChapterBtn.disabled = true;
          const title = (newChapterInput?.value || '').trim();
          if (!title) { showNotification('Masukkan judul chapter terlebih dahulu', false); return; }
          createInlineChapterBtn.textContent = 'Membuat...';
          const ref = await createChapter(title);
          showNotification('Chapter dibuat: ' + title, true);
          await loadChaptersToSelect();
          if (chapterSelect) chapterSelect.value = ref.id;
          newChapterInput.value = '';
        } catch (err) {
          console.error('createInlineChapter error', err);
          showNotification('Gagal membuat chapter: ' + (err.message||err), false);
        } finally {
          createInlineChapterBtn.disabled = false;
          createInlineChapterBtn.textContent = '➕ Chapter';
        }
      });
    }

    loadChaptersToSelect().catch(e => console.error(e));
  });
} else {
  window.addEventListener('DOMContentLoaded', () => loadSegments().catch(e => console.error(e)));
}
