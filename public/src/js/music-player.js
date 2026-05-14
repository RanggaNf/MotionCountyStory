/**
 * Music Player untuk Chapter Reading
 * Memutar file MP3 lokal dari folder /music
 */

const MUSIC_TRACKS = [
    { name: 'Backsound 1', id: 1 },
    { name: 'Backsound 2', id: 2 },
    { name: 'Backsound 3', id: 3 },
    { name: 'Backsound 4', id: 4 },
    { name: 'Backsound 5', id: 5 },
    { name: 'Backsound 6', id: 6 },
    { name: 'Backsound 7', id: 7 }
];

// URL ke file MP3 lokal di folder /music
const MUSIC_URLS = [
    '/music/track2.mp3',
    '/music/track1.mp3',
    '/music/track3.mp3',
    '/music/track4.mp3',
    '/music/track5.mp3',
    '/music/track6.mp3',
    '/music/track7.mp3'
];

// Amplifikasi untuk membuat suara lebih keras
// Standar 50% akan didengar sebagai 75% (50% * 1.5)
const VOLUME_AMPLIFIER = 1.5;

class MusicPlayer {
    constructor() {
        this.audio = null;
        this.currentIndex = 0;
        this.isPlaying = false;
        this.volume = parseFloat(localStorage.getItem('musicVolume')) || 0.50;
        // Amplifikasi volume dengan VOLUME_AMPLIFIER untuk membuat lebih keras
        this.amplifiedVolume = Math.min(this.volume * VOLUME_AMPLIFIER, 1.0);
        
        // Web Audio API untuk iOS compatibility
        this.audioContext = null;
        this.gainNode = null;
        this.source = null;
        this.useWebAudio = false;
        
        this.initPlayer();
    }

    initWebAudio() {
        // Initialize Web Audio API untuk iOS - panggil setelah audio element siap
        if (this.useWebAudio || !this.audioContext) {
            return; // Sudah diinit
        }
        
        try {
            if (!this.audioContext) {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                this.audioContext = new AudioContext();
            }
            
            // Setup source jika belum ada
            if (this.audio && !this.source) {
                this.source = this.audioContext.createMediaElementAudioElementSource(this.audio);
                this.gainNode = this.audioContext.createGain();
                this.gainNode.gain.value = this.amplifiedVolume;
                this.source.connect(this.gainNode);
                this.gainNode.connect(this.audioContext.destination);
                this.useWebAudio = true;
                console.log('✓ Web Audio API initialized for iOS');
            }
        } catch (e) {
            console.log('Web Audio API setup failed:', e.message);
        }
    }

    initPlayer() {
        // Buat HTML Audio element
        this.audio = new Audio();
        this.audio.volume = this.amplifiedVolume;
        this.audio.crossOrigin = "anonymous";
        
        // Event ketika musik selesai - otomatis main lagu berikutnya
        this.audio.addEventListener('ended', () => {
            console.log('🎵 Track ended, playing next...');
            this.playNext();
        });

        this.audio.addEventListener('error', (e) => {
            console.log('❌ Error memutar musik, lanjut ke lagu berikutnya:', e);
            this.playNext();
        });

        this.audio.addEventListener('playing', () => {
            console.log('▶️ Playing:', MUSIC_TRACKS[this.currentIndex].name);
        });
    }

    createMusicButton() {
        const btn = document.createElement('button');
        btn.id = 'musicBtn';
        btn.title = 'Buka Kontrol Musik';
        btn.className = 'floating-btn music-btn';
        btn.innerHTML = '🎵';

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

    togglePanel() {
        const panel = document.getElementById('musicControlPanel');
        if (panel) {
            const isHidden = panel.style.display === 'none';
            panel.style.display = isHidden ? 'block' : 'none';
        }
    }

    createControlPanel() {
        // Cek apakah panel sudah ada
        if (document.getElementById('musicControlPanel')) {
            this.attachEventListeners();
            return;
        }

        const panelHTML = `
            <div id="musicControlPanel">
                <div style="color: #d4af37; font-family: 'Cinzel', serif; font-size: 0.9rem; margin-bottom: 10px; font-weight: 600; text-align: center;">
                    🎶 Backsound
                </div>

                <!-- Now Playing -->
                <div id="nowPlayingInfo" style="background: rgba(212, 175, 55, 0.1); border: 1px solid rgba(212, 175, 55, 0.3); border-radius: 6px; padding: 8px; margin-bottom: 10px; text-align: center;">
                    <div id="nowPlayingTrack" style="color: #ffeb3b; font-family: 'Cinzel', serif; font-size: 0.8rem;"></div>
                </div>

                <!-- Volume Control -->
                <div style="margin-bottom: 10px;">
                    <div style="color: #d4af37; font-size: 0.75rem; margin-bottom: 4px;">🔊 Volume</div>
                    <div style="display: flex; gap: 6px; align-items: center;">
                        <input type="range" id="musicVolume" min="0" max="100" value="50" style="flex: 1; height: 4px; border-radius: 3px; background: rgba(139, 111, 71, 0.5); outline: none; -webkit-appearance: none; appearance: none;">
                        <span id="volumeDisplay" style="color: #d4af37; font-size: 0.7rem; min-width: 40px; text-align: right;">50%</span>
                    </div>
                </div>

                <style>
                    input[type='range']::-webkit-slider-thumb {
                        -webkit-appearance: none;
                        appearance: none;
                        width: 12px;
                        height: 12px;
                        border-radius: 50%;
                        background: #d4af37;
                        cursor: pointer;
                        box-shadow: 0 2px 6px rgba(212, 175, 55, 0.4);
                    }
                    input[type='range']::-moz-range-thumb {
                        width: 12px;
                        height: 12px;
                        border-radius: 50%;
                        background: #d4af37;
                        cursor: pointer;
                        border: none;
                        box-shadow: 0 2px 6px rgba(212, 175, 55, 0.4);
                    }
                </style>

                <!-- Playback Controls -->
                <div style="display: flex; gap: 6px;">
                    <button id="musicPauseBtn" style="flex: 1; padding: 8px; background: linear-gradient(135deg, #ff8c42, #ff6b35); border: none; color: white; border-radius: 4px; cursor: pointer; font-family: 'Cinzel', serif; font-weight: 600; font-size: 0.8rem; transition: all 0.3s ease;">
                        ⏸️ Jeda
                    </button>
                    <button id="musicNextBtn" style="flex: 1; padding: 8px; background: rgba(139, 111, 71, 0.5); border: 1px solid #8b6f47; color: #e8d4b8; border-radius: 4px; cursor: pointer; font-family: 'Cinzel', serif; font-weight: 600; font-size: 0.8rem; transition: all 0.3s ease;">
                        ⏭️ Next
                    </button>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', panelHTML);
        this.attachEventListeners();
    }

    attachEventListeners() {
        // Volume control
        const volumeSlider = document.getElementById('musicVolume');
        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                this.volume = e.target.value / 100;
                // Amplifikasi volume dengan VOLUME_AMPLIFIER (max 250%)
                this.amplifiedVolume = Math.min(this.volume * VOLUME_AMPLIFIER, 1.0);
                
                // Update volume di audio element
                if (this.audio) {
                    this.audio.volume = this.amplifiedVolume;
                }
                
                // Update volume di Web Audio API (untuk iOS)
                if (this.gainNode) {
                    this.gainNode.gain.value = this.amplifiedVolume;
                }
                
                localStorage.setItem('musicVolume', this.volume);
                document.getElementById('volumeDisplay').textContent = e.target.value + '%';
            });
        }

        // Pause button
        const pauseBtn = document.getElementById('musicPauseBtn');
        if (pauseBtn) {
            pauseBtn.addEventListener('click', () => {
                this.togglePlayPause();
            });
        }

        // Next button
        const nextBtn = document.getElementById('musicNextBtn');
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                this.playNext();
            });
        }
    }

    loadTrack(index) {
        if (index >= MUSIC_TRACKS.length) {
            index = 0;
        }
        if (index < 0) {
            index = MUSIC_TRACKS.length - 1;
        }

        this.currentIndex = index;
        const url = MUSIC_URLS[index];
        this.audio.src = url;
        
        // Update now playing
        const track = MUSIC_TRACKS[index];
        const nowPlayingTrack = document.getElementById('nowPlayingTrack');
        if (nowPlayingTrack) {
            nowPlayingTrack.textContent = `♫ ${track.name}`;
        }

        localStorage.setItem('lastMusicIndex', index);
        console.log('📀 Loaded track:', track.name, 'URL:', url);
    }

    play() {
        if (this.audio && this.audio.src) {
            // Initialize Web Audio API on first play (iOS requirement)
            this.initWebAudio();
            
            // Resume Web Audio Context jika ada (iOS requirement)
            if (this.audioContext && this.audioContext.state === 'suspended') {
                this.audioContext.resume().then(() => {
                    console.log('✓ Web Audio Context resumed');
                });
            }
            
            const playPromise = this.audio.play();
            if (playPromise !== undefined) {
                playPromise.catch(err => {
                    console.log('⚠️ Musik akan dimulai saat Anda berinteraksi dengan halaman:', err.message);
                    // Tunggu user interact dengan halaman
                    this.waitForUserInteraction();
                });
            }
            this.isPlaying = true;
            this.updatePlayButton();
        }
    }

    waitForUserInteraction() {
        // Tunggu klik, scroll, atau keyboard
        const startPlayOnInteraction = () => {
            console.log('🎵 User berinteraksi, musik dimulai...');
            if (this.audio && this.audio.src) {
                this.play();
            }
            // Hapus semua event listeners
            document.removeEventListener('click', startPlayOnInteraction);
            document.removeEventListener('scroll', startPlayOnInteraction);
            document.removeEventListener('keydown', startPlayOnInteraction);
            document.removeEventListener('touchstart', startPlayOnInteraction);
        };

        document.addEventListener('click', startPlayOnInteraction, { once: true });
        document.addEventListener('scroll', startPlayOnInteraction, { once: true });
        document.addEventListener('keydown', startPlayOnInteraction, { once: true });
        document.addEventListener('touchstart', startPlayOnInteraction, { once: true });
    }

    togglePlayPause() {
        if (this.isPlaying) {
            this.audio.pause();
            this.isPlaying = false;
        } else {
            this.play();
        }
        this.updatePlayButton();
    }

    playNext() {
        this.currentIndex++;
        if (this.currentIndex >= MUSIC_TRACKS.length) {
            this.currentIndex = 0;
        }
        
        this.loadTrack(this.currentIndex);
        
        if (this.isPlaying) {
            this.play();
        }
    }

    updatePlayButton() {
        const pauseBtn = document.getElementById('musicPauseBtn');
        if (pauseBtn) {
            pauseBtn.textContent = this.isPlaying ? '⏸️ Jeda' : '▶️ Mulai';
            pauseBtn.style.background = this.isPlaying 
                ? 'linear-gradient(135deg, #ff8c42, #ff6b35)'
                : 'linear-gradient(135deg, #6b96c8, #5080aa)';
        }
    }

    showMusicDialog() {
        // Cek apakah user sudah pernah setup musik (untuk chapter pertama saja)
        const musicSetupDone = localStorage.getItem('musicSetupDone') === 'true';
        
        // Jika user sudah dismiss dialog sebelumnya, auto-play musik di chapter baru
        if (musicSetupDone) {
            // Auto-play musik saat masuk chapter baru
            console.log('🎵 Auto-playing music for new chapter...');
            this.playNext(); // Ganti ke lagu berikutnya
            this.play();
            return;
        }

        // Buat overlay dan dialog
        const overlay = document.createElement('div');
        overlay.id = 'musicDialogOverlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.6);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999;
            backdrop-filter: blur(3px);
        `;

        const dialog = document.createElement('div');
        dialog.style.cssText = `
            background: linear-gradient(135deg, rgba(26, 15, 10, 0.98) 0%, rgba(45, 25, 15, 0.98) 100%);
            border: 2px solid #d4af37;
            border-radius: 12px;
            padding: 30px;
            max-width: 450px;
            width: 90%;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.8);
            text-align: center;
            color: #e8d4b8;
            font-family: 'Cinzel', serif;
        `;

        dialog.innerHTML = `
            <div style="font-size: 3rem; margin-bottom: 20px;">🎵</div>
            <h2 style="color: #d4af37; font-size: 1.8rem; margin-bottom: 15px; font-weight: 600;">Backsound Menanti Anda</h2>
            <p style="font-family: 'Crimson Text', serif; font-size: 1.1rem; line-height: 1.6; margin-bottom: 25px; color: #e8d4b8;">
                Kami telah menyiapkan backsound yang indah untuk menemani perjalanan membaca Anda. Musik akan menciptakan suasana yang lebih mendalam dan emosional dalam setiap cerita.
            </p>
            <div style="display: flex; gap: 12px; justify-content: center;">
                <button id="musicDialogOk" style="
                    padding: 12px 30px;
                    background: linear-gradient(135deg, #ff8c42, #ff6b35);
                    border: none;
                    color: white;
                    border-radius: 6px;
                    cursor: pointer;
                    font-family: 'Cinzel', serif;
                    font-weight: 600;
                    font-size: 1rem;
                    transition: all 0.3s ease;
                ">
                    ✓ Putar Musik
                </button>
                <button id="musicDialogCancel" style="
                    padding: 12px 30px;
                    background: rgba(139, 111, 71, 0.5);
                    border: 1px solid #8b6f47;
                    color: #e8d4b8;
                    border-radius: 6px;
                    cursor: pointer;
                    font-family: 'Cinzel', serif;
                    font-weight: 600;
                    font-size: 1rem;
                    transition: all 0.3s ease;
                ">
                    ✕ Nanti Saja
                </button>
            </div>
        `;

        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        // Event listeners untuk buttons
        document.getElementById('musicDialogOk').addEventListener('click', () => {
            localStorage.setItem('musicSetupDone', 'true');
            overlay.remove();
            this.play(); // Langsung mainkan musik
        });

        document.getElementById('musicDialogCancel').addEventListener('click', () => {
            localStorage.setItem('musicSetupDone', 'true');
            overlay.remove();
            // Tunggu interaksi user sebelum play musik
            this.waitForUserInteraction();
        });

        // Hover effects
        const okBtn = document.getElementById('musicDialogOk');
        okBtn.addEventListener('mouseenter', function() {
            this.style.transform = 'scale(1.05)';
            this.style.boxShadow = '0 4px 12px rgba(255, 107, 53, 0.4)';
        });
        okBtn.addEventListener('mouseleave', function() {
            this.style.transform = 'scale(1)';
            this.style.boxShadow = 'none';
        });
    }

    initialize() {
        // Buat floating button terlebih dahulu
        this.createMusicButton();

        // Buat kontrol panel (tersembunyi)
        this.createControlPanel();

        // Load trek terakhir atau mulai dari awal
        const lastIndex = parseInt(localStorage.getItem('lastMusicIndex')) || 0;
        this.loadTrack(lastIndex);

        // Tampilkan dialog jika di halaman chapter
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.has('chapter')) {
            // Delay sedikit agar DOM sudah siap
            setTimeout(() => {
                this.showMusicDialog();
            }, 500);
        }

        console.log('🎵 Music player ready');
    }
}

// Inisialisasi ketika DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        const player = new MusicPlayer();
        player.initialize();
    });
} else {
    const player = new MusicPlayer();
    player.initialize();
}

export { MusicPlayer };
