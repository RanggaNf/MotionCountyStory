/**
 * Navigation and Feedback System
 * Handles top navigation bar, mobile menu, and feedback/comment modals
 */

document.addEventListener('DOMContentLoaded', function() {
    initializeNavigation();
    initializeFeedbackSystem();
});

// ===== NAVIGATION FUNCTIONS =====
function initializeNavigation() {
    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-menu');
    const navLinks = document.querySelectorAll('.nav-menu a');

    // Toggle mobile menu
    if (navToggle) {
        navToggle.addEventListener('click', function() {
            navMenu?.classList.toggle('active');
            navToggle.innerHTML = navMenu?.classList.contains('active') ? '✕' : '☰';
        });
    }

    // Close menu when link is clicked
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            // Remove active class from all links
            navLinks.forEach(l => l.classList.remove('active'));
            // Add active class to clicked link
            this.classList.add('active');
            
            // Close mobile menu
            if (navMenu?.classList.contains('active')) {
                navMenu.classList.remove('active');
                if (navToggle) navToggle.innerHTML = '☰';
            }

            // Handle navigation
            const href = this.getAttribute('href');
            if (href && href.startsWith('#')) {
                e.preventDefault();
                const section = document.querySelector(href);
                if (section) {
                    section.scrollIntoView({ behavior: 'smooth' });
                }
            }
        });
    });

    // Highlight active link on scroll
    window.addEventListener('scroll', () => {
        highlightActiveNavLink();
    });
}

function highlightActiveNavLink() {
    const sections = document.querySelectorAll('[id]');
    const navLinks = document.querySelectorAll('.nav-menu a');
    
    let current = '';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.clientHeight;
        if (window.scrollY >= sectionTop - 100) {
            current = section.getAttribute('id');
        }
    });

    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${current}`) {
            link.classList.add('active');
        }
    });
}

// ===== FEEDBACK SYSTEM FUNCTIONS =====
function initializeFeedbackSystem() {
    // Get modal elements
    const suggestionModal = document.getElementById('suggestionModal');
    const commentModal = document.getElementById('commentModal');
    
    // Get all suggestion buttons
    const suggestionBtns = document.querySelectorAll('#suggestionBtn, #footerSuggestionBtn, #landingSuggestionBtn');
    
    // Get all comment buttons
    const commentBtns = document.querySelectorAll('#commentBtn, #footerCommentBtn, #landingCommentBtn');
    
    const closeBtns = document.querySelectorAll('.close-btn');

    // Suggestion buttons
    suggestionBtns.forEach(btn => {
        if (btn) {
            btn.addEventListener('click', () => {
                if (suggestionModal) {
                    suggestionModal.classList.add('active');
                    suggestionModal.style.display = 'flex';
                }
            });
        }
    });

    // Comment buttons
    commentBtns.forEach(btn => {
        if (btn) {
            btn.addEventListener('click', () => {
                if (commentModal) {
                    commentModal.classList.add('active');
                    commentModal.style.display = 'flex';
                }
            });
        }
    });

    // Close buttons
    closeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const modal = this.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
                modal.style.display = 'none';
            }
        });
    });

    // Close modal when clicking outside
    [suggestionModal, commentModal].forEach(modal => {
        if (modal) {
            modal.addEventListener('click', function(e) {
                if (e.target === this) {
                    this.classList.remove('active');
                    this.style.display = 'none';
                }
            });
        }
    });

    // Form submission
    setupFormHandlers();
}

function setupFormHandlers() {
    // Suggestion form
    const suggestionForm = document.getElementById('suggestionForm');
    if (suggestionForm) {
        suggestionForm.addEventListener('submit', function(e) {
            e.preventDefault();
            handleFormSubmission('suggestion', this);
        });
    }

    // Comment form
    const commentForm = document.getElementById('commentForm');
    if (commentForm) {
        commentForm.addEventListener('submit', function(e) {
            e.preventDefault();
            handleFormSubmission('comment', this);
        });
    }
}

function handleFormSubmission(type, form) {
    // Get form values - support both ID and name attributes
    const nameInput = form.querySelector('#comment_name, #suggestionName, [name="name"]');
    const emailInput = form.querySelector('#comment_email, #suggestion_email, [name="email"]');
    const messageInput = form.querySelector('#comment_message, #suggestion_message, [name="message"]');
    
    const formData = {
        type: type,
        name: nameInput?.value || '',
        email: emailInput?.value || '',
        message: messageInput?.value || '',
        timestamp: new Date().toLocaleString('id-ID')
    };

    // Validate form - check name and message are required (both always required for comments)
    if (!formData.name.trim() || !formData.message.trim()) {
        showNotification('Silakan isi semua field! Nama dan komentar harus diisi.', 'error');
        return;
    }

    // Validate email format only if email field exists
    if (emailInput !== null && !isValidEmail(formData.email)) {
        showNotification('Format email tidak valid!', 'error');
        return;
    }

    // Show success message
    showNotification(
        type === 'suggestion' 
            ? 'Terima kasih! Saran Anda telah diterima.' 
            : 'Terima kasih! Komentar Anda telah diterima.',
        'success'
    );

    // Reset form
    form.reset();

    // Close modal after 2 seconds
    setTimeout(() => {
        const modal = form.closest('.modal');
        if (modal) modal.classList.remove('active');
    }, 2000);
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#4caf50' : type === 'error' ? '#f44336' : '#2196f3'};
        color: white;
        padding: 15px 20px;
        border-radius: 4px;
        font-family: 'Crimson Text', serif;
        z-index: 4000;
        animation: slideIn 0.3s ease;
        max-width: 300px;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// ===== UTILITY FUNCTIONS =====
function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        section.scrollIntoView({ behavior: 'smooth' });
    }
}

// Add slide animation styles
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }

    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Export functions for global use
window.scrollToSection = scrollToSection;
