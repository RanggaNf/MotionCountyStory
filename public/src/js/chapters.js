// src/js/chapters.js
// Chapter Management Module
import { 
    collection, 
    query,
    orderBy,
    getDocs
} from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-firestore.js';
import { incrementViewCount, getViewCountOnce } from './views-counter.js';

// Import Firebase instance from config - correct relative path
import { db } from '../config/firebase-config.js';
const isAdminPage = window.location.pathname.includes('admin.html');

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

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

function showLoading(show = true) {
    const loader = document.getElementById('loadingIndicator');
    if (loader) {
        loader.style.display = show ? 'block' : 'none';
    }
}

async function initializeChapters() {
    try {
        console.log('📚 Starting to fetch chapters...');
        const { getViewCount } = await import('./views-counter.js');
        
        const chapRef = collection(db, 'chapters');
        console.log('✓ Chapters collection reference created');
        
        const q = query(chapRef, orderBy('order', 'asc'));
        console.log('✓ Query created with orderBy');
        
        const chapSnap = await getDocs(q);
        console.log('✓ Documents fetched, count:', chapSnap.size);
        
        const chapters = [];
        
        chapSnap.forEach(d => {
            const chapterData = { id: d.id, ...d.data() };
            chapters.push(chapterData);
            console.log('✓ Added chapter:', chapterData.id, chapterData.title);
        });
        
        console.log('📚 Total chapters fetched:', chapters.length);
        
        // Load view counts for all chapters (async, non-blocking)
        chapters.forEach(chapter => {
            getViewCountOnce(chapter.id).then(count => {
                const viewElement = document.getElementById(`views-${chapter.id}`);
                if (viewElement) {
                    const countSpan = viewElement.querySelector('.count');
                    if (countSpan) {
                        countSpan.textContent = count;
                    }
                }
            }).catch(err => console.error(`Error loading view count for ${chapter.id}:`, err));
        });
        console.log('✅ Fetched chapters:', chapters);

        const latestChapters = document.getElementById('latestChapters');
        console.log('🔍 Element latestChapters found:', !!latestChapters);
        
        if (latestChapters) {
            if (chapters.length === 0) {
                console.warn('⚠️ No chapters found! Showing empty message');
                latestChapters.innerHTML = '<div class="no-chapters">Belum ada chapter tersedia.</div>';
                return;
            }

            const html = chapters
                .map(chapter => `
                    <a href="chapter.html?chapter=${chapter.id}" class="chapter-card" data-chapter-id="${chapter.id}">
                        <h3>Chapter ${escapeHtml(String(chapter.order || ''))} :</h3>
                        <h4>${escapeHtml(chapter.title || '')}</h4>
                        <div class="chapter-info">
                            <span class="views-count" id="views-${chapter.id}">
                                <i class="fas fa-eye"></i>
                                <span class="count">...</span>
                            </span>
                            <p>Klik untuk membaca</p>
                        </div>
                    </a>
                `).join('');
            
            console.log('📝 Generated HTML for', chapters.length, 'chapters');
            latestChapters.innerHTML = html;
            console.log('✅ Chapters rendered to DOM');
        } else {
            console.error('❌ Element latestChapters NOT FOUND in DOM!');
        }

        const chapterList = document.getElementById('chapterList');
        if (chapterList) {
            chapterList.innerHTML = chapters
                .map(chapter => `
                    <li>
                        <a href="#" data-chapter-id="${escapeHtml(chapter.id)}" class="chapter-link">
                            Chapter ${escapeHtml(String(chapter.order || ''))} : ${escapeHtml(chapter.title || '')}
                        </a>
                    </li>
                `).join('');
            
            const chapterLinks = chapterList.querySelectorAll('.chapter-link');
            chapterLinks.forEach(link => {
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    const chapterId = link.getAttribute('data-chapter-id');
                    loadChapter(chapterId);
                });
            });
        }

        const chapterFilter = document.getElementById('chapterFilter');
        if (chapterFilter) {
            chapterFilter.innerHTML = chapters
                .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title || c.id)}</option>`)
                .join('');
        }

    } catch (error) {
        console.error('❌ Error initializing chapters:', error);
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('Full error:', error);
        showNotification('Gagal memuat daftar chapter', false);
    }
}

async function loadChapter(chapterId) {
    try {
        if (!chapterId) return;

        const { incrementViewCount } = await import('./views-counter.js');
        await incrementViewCount(chapterId);

        history.pushState({ page: 'chapter', id: chapterId }, '', `?chapter=${chapterId}`);

        const landingHero = document.getElementById('landingSection');
        const chaptersSection = document.getElementById('chapters');
        const commentsSection = document.getElementById('commentsSection');
        const storyContainer = document.getElementById('storyContainer');
        const sidebar = document.getElementById('sidebar');
        
        if (sidebar && sidebar.classList.contains('active')) {
            sidebar.classList.remove('active');
        }

        if (landingHero) landingHero.style.display = 'none';
        if (chaptersSection) chaptersSection.style.display = 'none';
        if (commentsSection) commentsSection.style.display = 'none';
        if (storyContainer) {
            storyContainer.style.display = 'block';
            showLoading(true);
        }

        const chapterFilter = document.getElementById('chapterFilter');
        if (chapterFilter) {
            chapterFilter.value = chapterId;
            chapterFilter.dispatchEvent(new Event('change'));
        }

        window.scrollTo(0, 0);

    } catch (error) {
        console.error('Error loading chapter:', error);
        showNotification('Gagal memuat chapter', false);
    } finally {
        showLoading(false);
    }
}

function returnToLanding() {
    const url = new URL(window.location);
    url.searchParams.delete('chapter');
    history.pushState({}, '', url);

    const landingSection = document.getElementById('landingSection');
    const chaptersSection = document.getElementById('chapters');
    const commentsSection = document.getElementById('commentsSection');
    const worldIntro = document.querySelector('.world-intro');
    const features = document.querySelector('.features');
    const storyContainer = document.getElementById('storyContainer');
    const sidebar = document.getElementById('sidebar');

    if (landingSection) landingSection.style.display = 'flex';
    if (chaptersSection) chaptersSection.style.display = 'block';
    if (commentsSection) commentsSection.style.display = 'block';
    if (worldIntro) worldIntro.style.display = 'block';
    if (features) features.style.display = 'block';
    if (storyContainer) storyContainer.style.display = 'none';
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }

    const currentUrl = new URL(window.location);
    currentUrl.searchParams.delete('chapter');
    history.pushState({ page: 'landing' }, '', currentUrl.pathname);
    
    window.scrollTo(0, 0);
}

window.returnToLanding = returnToLanding;

window.addEventListener('popstate', (event) => {
    if (!event.state || event.state.page === 'landing') {
        returnToLanding();
    }
});

function getChapterFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('chapter');
}

window.addEventListener('DOMContentLoaded', () => {
    console.log('🔄 DOMContentLoaded fired');
    console.log('Current page:', window.location.pathname);
    console.log('Is admin page:', isAdminPage);
    
    if (!isAdminPage) {
        console.log('🚀 Initializing chapters for non-admin page...');
        initializeChapters().then(() => {
            console.log('✅ initializeChapters completed');
            const chapterId = getChapterFromUrl();
            console.log('Chapter ID from URL:', chapterId);
            if (chapterId) {
                console.log('Loading chapter:', chapterId);
                loadChapter(chapterId);
            }
        }).catch(err => {
            console.error('❌ Error in initializeChapters:', err);
        });
    } else {
        console.log('⏭️ Skipping chapter init (admin page)');
    }

    const backButton = document.getElementById('backToLanding');
    if (backButton) {
        backButton.addEventListener('click', (e) => {
            e.preventDefault();
            returnToLanding();
        });
    }
});
