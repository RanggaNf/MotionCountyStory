// Index Page Interactions
// Handles sidebar, reading progress, and other page interactions

document.addEventListener('DOMContentLoaded', () => {
    // ===== SIDEBAR TOGGLE =====
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    
    if (sidebarToggle && sidebar) {
        // Toggle sidebar on button click
        sidebarToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            sidebar.classList.toggle('active');
        });

        // Close sidebar when clicking outside
        document.addEventListener('click', (e) => {
            if (!sidebar.contains(e.target) && !sidebarToggle.contains(e.target)) {
                sidebar.classList.remove('active');
            }
        });

        // Close sidebar when clicking a chapter link
        const chapterLinks = sidebar.querySelectorAll('a');
        chapterLinks.forEach(link => {
            link.addEventListener('click', () => {
                sidebar.classList.remove('active');
            });
        });
    }

    // ===== READING PROGRESS BAR =====
    const progressBar = document.getElementById('progressBar');
    if (progressBar) {
        window.addEventListener('scroll', () => {
            const scrollTop = window.scrollY;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            const scrolled = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
            progressBar.style.width = scrolled + '%';
        });
    }

    // ===== BACK TO LANDING =====
    const backButton = document.getElementById('backToLanding');
    if (backButton) {
        backButton.addEventListener('click', (e) => {
            e.preventDefault();
            returnToLanding();
        });
    }
});

// Function to return to landing page (from chapters.js)
function returnToLanding() {
    const url = new URL(window.location);
    url.searchParams.delete('chapter');
    history.pushState({}, '', url);

    const landingSection = document.getElementById('landingSection');
    const chaptersSection = document.getElementById('chapters');
    const worldIntro = document.querySelector('.world-intro');
    const features = document.querySelector('.features');
    const storyContainer = document.getElementById('storyContainer');
    const sidebar = document.getElementById('sidebar');

    if (landingSection) landingSection.style.display = 'flex';
    if (chaptersSection) chaptersSection.style.display = 'block';
    if (worldIntro) worldIntro.style.display = 'block';
    if (features) features.style.display = 'block';
    if (storyContainer) storyContainer.style.display = 'none';
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }

    window.scrollTo(0, 0);
}

// Make returnToLanding available globally if needed
window.returnToLanding = returnToLanding;
