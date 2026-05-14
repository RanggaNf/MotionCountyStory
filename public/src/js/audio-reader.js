/**
 * Audio Reader Module
 * Text-to-Speech untuk membaca cerita otomatis
 * Menggunakan Web Speech API (gratis, built-in di browser)
 */

class AudioReader {
    constructor() {
        this.synth = window.speechSynthesis;
        this.isReading = false;
        this.isPaused = false;
        this.currentUtterance = null;
        this.allParagraphs = [];
        this.currentParagraphIndex = 0;
        this.rate = parseFloat(localStorage.getItem('ttsRate')) || 0.85;
        this.pitch = parseFloat(localStorage.getItem('ttsPitch')) || 1.3;
        this.volume = parseFloat(localStorage.getItem('ttsVolume')) || 1.0;
        this.voice = null;
        this.highlightedElement = null;
        
        this.initVoices();
        this.setupVoiceChangeListener();
    }

    /**
     * Initialize available voices
     */
    initVoices() {
        const voices = this.synth.getVoices();
        
        // Prefer Indonesian voice (id-ID or id) - untuk fallback
        this.voice = voices.find(v => v.lang.startsWith('id')) || 
                     voices.find(v => v.lang.includes('Indonesia')) ||
                     voices[0]; // Fallback ke default jika tidak ada Indonesian
        
        console.log('🔊 TTS Voice loaded:', this.voice?.name || 'Default', 'Lang:', this.voice?.lang);
    }

    /**
     * Setup voice change listener (some browsers load voices asynchronously)
     */
    setupVoiceChangeListener() {
        if (this.synth.onvoiceschanged !== undefined) {
            this.synth.onvoiceschanged = () => this.initVoices();
        }
    }

    /**
     * Extract all readable paragraphs from chapter content
     */
    extractParagraphs() {
        const contentDiv = document.getElementById('chapterContent');
        if (!contentDiv) return [];

        // Get chapter info
        const chapterNumberEl = contentDiv.querySelector('.chapter-number');
        const chapterTitleEl = contentDiv.querySelector('.chapter-title');
        
        let chapterNumber = '';
        let chapterTitle = '';
        if (chapterNumberEl && chapterTitleEl) {
            chapterNumber = chapterNumberEl.textContent.trim();
            chapterTitle = chapterTitleEl.textContent.trim();
        }

        const result = [];

        // Add chapter title at the beginning - split into 2 items for pause
        if (chapterNumber) {
            result.push({
                element: null,
                text: chapterNumber,
                index: 0,
                type: 'chapter-number'
            });
        }
        
        if (chapterTitle) {
            result.push({
                element: null,
                text: chapterTitle,
                index: result.length,
                type: 'chapter-title'
            });
        }

        // Get all segments
        const segments = contentDiv.querySelectorAll('.segment');
        let paragraphIndex = result.length;

        segments.forEach((segment, segmentIdx) => {
            // Get segment title if exists - split into 2 items for pause
            const segmentTitleEl = segment.querySelector('.segment-title');
            if (segmentTitleEl) {
                const segmentTitle = segmentTitleEl.textContent.trim();
                
                // Add segment number/label
                result.push({
                    element: null,
                    text: `Segmen ${segmentIdx + 1}`,
                    index: paragraphIndex,
                    type: 'segment-label'
                });
                paragraphIndex++;
                
                // Add segment title
                result.push({
                    element: segmentTitleEl,
                    text: segmentTitle,
                    index: paragraphIndex,
                    type: 'segment-title'
                });
                paragraphIndex++;
            }

            // Get all paragraphs in segment
            const paragraphs = segment.querySelectorAll('.segment-content p');
            paragraphs.forEach((p) => {
                if (p.textContent.trim()) {
                    result.push({
                        element: p,
                        text: p.textContent.trim(),
                        index: paragraphIndex,
                        type: 'paragraph'
                    });
                    paragraphIndex++;
                }
            });
        });

        console.log(`📖 Extracted ${result.length} items for reading (titles + paragraphs)`);
        return result;
    }

    /**
     * Create floating button untuk audio reader
     */
    createAudioButton() {
        const btn = document.createElement('button');
        btn.id = 'audioReaderBtn';
        btn.title = 'Baca Cerita (Text-to-Speech)';
        btn.setAttribute('aria-label', 'Audio Reader');
        btn.className = 'floating-btn audio-reader-btn';
        btn.innerHTML = '🔊';

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.togglePanel();
        });

        // Add ke floating buttons container, atau langsung ke body jika belum ada
        const container = document.querySelector('.floating-buttons-container');
        if (container) {
            container.appendChild(btn);
        } else {
            document.body.appendChild(btn);
        }
    }

    /**
     * Toggle audio reader panel visibility
     */
    togglePanel() {
        const panel = document.getElementById('audioReaderPanel');
        if (panel) {
            const isHidden = panel.style.display === 'none';
            panel.style.display = isHidden ? 'block' : 'none';
            
            // Tutup panel lain saat membuka audio reader panel
            if (isHidden) {
                document.getElementById('musicControlPanel')?.style?.setProperty('display', 'none', 'important');
                document.getElementById('fontSettingsPanel')?.style?.setProperty('display', 'none', 'important');
            }
        }
    }

    /**
     * Create audio reader control panel
     */
    createControlPanel() {
        if (document.getElementById('audioReaderPanel')) {
            return; // Already exists
        }

        const panelHTML = `
            <div id="audioReaderPanel" class="audio-reader-panel">
                <!-- Header -->
                <div class="audio-reader-header">
                    <div class="audio-reader-title">🔊 Audio Reader</div>
                    <button id="audioReaderClose" class="audio-reader-close" aria-label="Close">✕</button>
                </div>

                <!-- Now Playing Info -->
                <div class="audio-reader-info">
                    <div id="audioReaderStatus" class="audio-reader-status">Ready</div>
                    <div id="audioReaderProgress" class="audio-reader-progress">
                        <span id="currentParagraph">0</span> / <span id="totalParagraphs">0</span>
                    </div>
                </div>

                <!-- Speed Control -->
                <div class="audio-reader-control">
                    <label for="ttsSpeed" class="control-label">⚡ Kecepatan</label>
                    <div class="control-input-group">
                        <input type="range" id="ttsSpeed" class="control-slider" min="0.5" max="2" step="0.1" value="1.0">
                        <span id="speedDisplay" class="control-display">1.0x</span>
                    </div>
                </div>

                <!-- Pitch Control -->
                <div class="audio-reader-control">
                    <label for="ttsPitch" class="control-label">🎵 Nada Suara</label>
                    <div class="control-input-group">
                        <input type="range" id="ttsPitch" class="control-slider" min="0.5" max="2" step="0.1" value="1.0">
                        <span id="pitchDisplay" class="control-display">1.0x</span>
                    </div>
                </div>

                <!-- Volume Control -->
                <div class="audio-reader-control">
                    <label for="ttsVolume" class="control-label">🔉 Volume</label>
                    <div class="control-input-group">
                        <input type="range" id="ttsVolume" class="control-slider" min="0" max="100" step="10" value="100">
                        <span id="volumeDisplay" class="control-display">100%</span>
                    </div>
                </div>

                <!-- Playback Controls -->
                <div class="audio-reader-buttons">
                    <button id="audioPlayBtn" class="audio-btn audio-btn-primary">
                        ▶️ Baca
                    </button>
                    <button id="audioPauseBtn" class="audio-btn audio-btn-secondary" disabled>
                        ⏸️ Jeda
                    </button>
                    <button id="audioStopBtn" class="audio-btn audio-btn-secondary" disabled>
                        ⏹️ Stop
                    </button>
                </div>

                <!-- Navigation -->
                <div class="audio-reader-buttons">
                    <button id="audioPrevBtn" class="audio-btn audio-btn-small" title="Paragraph sebelumnya">
                        ⬆️ Prev
                    </button>
                    <button id="audioNextBtn" class="audio-btn audio-btn-small" title="Paragraph berikutnya">
                        ⬇️ Next
                    </button>
                </div>

                <!-- Highlight Indicator -->
                <div class="audio-reader-note">
                    💡 Teks yang dibaca akan di-highlight
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', panelHTML);
        this.attachEventListeners();
    }

    /**
     * Attach event listeners ke control elements
     */
    attachEventListeners() {
        // Close button
        const closeBtn = document.getElementById('audioReaderClose');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.togglePanel());
        }

        // Play button
        const playBtn = document.getElementById('audioPlayBtn');
        if (playBtn) {
            playBtn.addEventListener('click', () => this.startReading());
        }

        // Pause button
        const pauseBtn = document.getElementById('audioPauseBtn');
        if (pauseBtn) {
            pauseBtn.addEventListener('click', () => this.togglePause());
        }

        // Stop button
        const stopBtn = document.getElementById('audioStopBtn');
        if (stopBtn) {
            stopBtn.addEventListener('click', () => this.stopReading());
        }

        // Next paragraph
        const nextBtn = document.getElementById('audioNextBtn');
        if (nextBtn) {
            nextBtn.addEventListener('click', () => this.nextParagraph());
        }

        // Previous paragraph
        const prevBtn = document.getElementById('audioPrevBtn');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => this.previousParagraph());
        }

        // Speed control
        const speedSlider = document.getElementById('ttsSpeed');
        if (speedSlider) {
            speedSlider.addEventListener('input', (e) => {
                this.rate = parseFloat(e.target.value);
                document.getElementById('speedDisplay').textContent = this.rate.toFixed(1) + 'x';
                localStorage.setItem('ttsRate', this.rate);
            });
        }

        // Pitch control
        const pitchSlider = document.getElementById('ttsPitch');
        if (pitchSlider) {
            pitchSlider.addEventListener('input', (e) => {
                this.pitch = parseFloat(e.target.value);
                document.getElementById('pitchDisplay').textContent = this.pitch.toFixed(1) + 'x';
                localStorage.setItem('ttsPitch', this.pitch);
            });
        }

        // Volume control
        const volumeSlider = document.getElementById('ttsVolume');
        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                this.volume = parseInt(e.target.value) / 100;
                document.getElementById('volumeDisplay').textContent = e.target.value + '%';
                localStorage.setItem('ttsVolume', this.volume);
                
                // Update volume real-time jika sedang membaca
                if (this.isReading && this.currentUtterance) {
                    try {
                        // Web Speech API: pause dan resume untuk apply volume baru
                        this.synth.pause();
                        this.currentUtterance.volume = this.volume;
                        setTimeout(() => {
                            this.synth.resume();
                        }, 100);
                    } catch (e) {
                        console.log('Fallback: volume change akan diterapkan untuk paragraf berikutnya');
                    }
                }
            });
        }
    }

    /**
     * Start reading dari paragraph pertama
     */
    startReading() {
        if (this.allParagraphs.length === 0) {
            this.allParagraphs = this.extractParagraphs();
            if (this.allParagraphs.length === 0) {
                alert('❌ Tidak ada teks untuk dibaca');
                return;
            }
            document.getElementById('totalParagraphs').textContent = this.allParagraphs.length;
        }

        if (this.isReading && !this.isPaused) {
            console.log('Already reading');
            return;
        }

        this.isReading = true;
        this.isPaused = false;
        this.updateButtonStates();
        this.updateStatus('Membaca...');

        // If paused, resume current utterance
        if (this.isPaused && this.currentUtterance) {
            this.synth.resume();
            this.isPaused = false;
            return;
        }

        // Start from current paragraph
        this.readParagraph(this.currentParagraphIndex);
    }

    /**
     * Read specific paragraph by index
     */
    readParagraph(index) {
        if (index < 0 || index >= this.allParagraphs.length) {
            this.stopReading();
            return;
        }

        this.currentParagraphIndex = index;
        const paragraph = this.allParagraphs[index];

        // Remove previous highlight
        if (this.highlightedElement) {
            this.highlightedElement.classList.remove('tts-highlight');
        }

        // Highlight current paragraph (only for paragraph type, not titles)
        if (paragraph.element && paragraph.type === 'paragraph') {
            paragraph.element.classList.add('tts-highlight');
            this.highlightedElement = paragraph.element;
            // Scroll into view
            paragraph.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (paragraph.element && paragraph.type === 'segment-title') {
            paragraph.element.classList.add('tts-highlight');
            this.highlightedElement = paragraph.element;
            paragraph.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        // Update progress
        document.getElementById('currentParagraph').textContent = index + 1;

        // Create utterance
        const utterance = new SpeechSynthesisUtterance(paragraph.text);
        utterance.rate = this.rate;
        utterance.pitch = this.pitch;
        utterance.volume = this.volume;
        
        if (this.voice) {
            utterance.voice = this.voice;
        }

        utterance.lang = 'id-ID'; // Indonesian - explicitly set language

        utterance.onstart = () => {
            console.log(`🔊 Reading ${paragraph.type} ${index + 1}/${this.allParagraphs.length}`);
            this.updateStatus(`Membaca ${index + 1}/${this.allParagraphs.length}`);
        };

        utterance.onend = () => {
            console.log(`✓ Item ${index + 1} finished`);
            // Remove highlight (safely check if element exists)
            if (paragraph.element && paragraph.element.classList) {
                paragraph.element.classList.remove('tts-highlight');
            }
            
            // Read next paragraph
            if (index + 1 < this.allParagraphs.length) {
                this.readParagraph(index + 1);
            } else {
                this.finishReading();
            }
        };

        utterance.onerror = (event) => {
            console.error('❌ Speech error:', event.error);
            this.updateStatus('❌ Error: ' + event.error);
        };

        this.currentUtterance = utterance;
        this.synth.speak(utterance);
    }

    /**
     * Toggle pause/resume
     */
    togglePause() {
        if (this.isReading) {
            if (this.isPaused) {
                this.synth.resume();
                this.isPaused = false;
                this.updateStatus('Melanjutkan...');
            } else {
                this.synth.pause();
                this.isPaused = true;
                this.updateStatus('Terjeda');
            }
            this.updateButtonStates();
        }
    }

    /**
     * Stop reading
     */
    stopReading() {
        this.synth.cancel();
        this.isReading = false;
        this.isPaused = false;
        this.currentParagraphIndex = 0;
        
        // Remove all highlights (safely check if element exists)
        this.allParagraphs.forEach(p => {
            if (p.element) { // Check if element exists before accessing classList
                p.element.classList.remove('tts-highlight');
            }
        });
        this.highlightedElement = null;

        this.updateStatus('Berhenti');
        this.updateButtonStates();
        console.log('⏹️ Reading stopped');
    }

    /**
     * Read next paragraph
     */
    nextParagraph() {
        this.synth.cancel();
        this.isReading = false;
        
        if (this.currentParagraphIndex + 1 < this.allParagraphs.length) {
            this.currentParagraphIndex++;
            this.startReading();
        }
    }

    /**
     * Read previous paragraph
     */
    previousParagraph() {
        this.synth.cancel();
        this.isReading = false;
        
        if (this.currentParagraphIndex - 1 >= 0) {
            this.currentParagraphIndex--;
            this.startReading();
        }
    }

    /**
     * Finish reading
     */
    finishReading() {
        this.isReading = false;
        this.isPaused = false;
        this.updateStatus('✓ Selesai dibaca');
        this.updateButtonStates();
        
        // Remove highlight (safely check if element exists)
        if (this.highlightedElement && this.highlightedElement.classList) {
            this.highlightedElement.classList.remove('tts-highlight');
        }

        console.log('✅ All paragraphs read');
    }

    /**
     * Update status display
     */
    updateStatus(text) {
        const statusEl = document.getElementById('audioReaderStatus');
        if (statusEl) {
            statusEl.textContent = text;
        }
    }

    /**
     * Update button states based on reading status
     */
    updateButtonStates() {
        const playBtn = document.getElementById('audioPlayBtn');
        const pauseBtn = document.getElementById('audioPauseBtn');
        const stopBtn = document.getElementById('audioStopBtn');

        if (this.isReading) {
            if (playBtn) playBtn.disabled = true;
            if (pauseBtn) pauseBtn.disabled = false;
            if (stopBtn) stopBtn.disabled = false;
        } else {
            if (playBtn) playBtn.disabled = false;
            if (pauseBtn) pauseBtn.disabled = true;
            if (stopBtn) stopBtn.disabled = true;
        }
    }

    /**
     * Initialize audio reader
     */
    initialize() {
        console.log('🔊 Initializing Audio Reader...');
        
        // Check if on chapter page
        const urlParams = new URLSearchParams(window.location.search);
        if (!urlParams.has('chapter')) {
            console.log('⏭️ Audio Reader hanya tersedia di halaman chapter');
            return;
        }

        this.createAudioButton();
        this.createControlPanel();
        
        console.log('✅ Audio Reader ready');
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        const reader = new AudioReader();
        reader.initialize();
    });
} else {
    const reader = new AudioReader();
    reader.initialize();
}

export { AudioReader };
