// src/js/settings.js
// Reading Settings & Preferences Module
document.addEventListener('DOMContentLoaded', () => {
    const preferencesToggle = document.getElementById('preferencesToggle');
    const preferencesPanel = document.getElementById('preferencesPanel');
    const readingPreferences = document.getElementById('readingPreferences');
    const storyContainer = document.getElementById('storyContainer');
    
    if (preferencesToggle && preferencesPanel) {
        preferencesToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            preferencesPanel.classList.toggle('active');
            console.log('Settings panel toggled');
        });

        document.addEventListener('click', (e) => {
            if (!readingPreferences.contains(e.target)) {
                preferencesPanel.classList.remove('active');
            }
        });

        preferencesPanel.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }

    let fontSize = localStorage.getItem('fontSize') || 1;
    fontSize = parseFloat(fontSize);
    if (storyContainer) {
        storyContainer.style.fontSize = fontSize + 'em';
    }

    const increaseFontBtn = document.getElementById('increaseFontBtn');
    const decreaseFontBtn = document.getElementById('decreaseFontBtn');

    if (increaseFontBtn) {
        increaseFontBtn.addEventListener('click', (e) => {
            e.preventDefault();
            fontSize = Math.min(1.5, fontSize + 0.1);
            if (storyContainer) {
                storyContainer.style.fontSize = fontSize + 'em';
                localStorage.setItem('fontSize', fontSize);
            }
        });
    }

    if (decreaseFontBtn) {
        decreaseFontBtn.addEventListener('click', (e) => {
            e.preventDefault();
            fontSize = Math.max(0.8, fontSize - 0.1);
            if (storyContainer) {
                storyContainer.style.fontSize = fontSize + 'em';
                localStorage.setItem('fontSize', fontSize);
            }
        });
    }
});
