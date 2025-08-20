// Welcome page JavaScript

document.addEventListener('DOMContentLoaded', () => {
    // Check if user is already authenticated and redirect to dashboard
    checkAutoRedirect();
    
    setupEventListeners();
});

function setupEventListeners() {
    // Learn more button
    const learnMoreBtn = document.getElementById('learn-more-btn');
    learnMoreBtn?.addEventListener('click', () => {
        const featuresSection = document.getElementById('features');
        featuresSection?.scrollIntoView({ behavior: 'smooth' });
    });
    
    // Get started buttons
    const getStartedBtn = document.getElementById('get-started-btn');
    const getStartedBtn2 = document.getElementById('get-started-btn-2');
    
    getStartedBtn?.addEventListener('click', navigateToLogin);
    getStartedBtn2?.addEventListener('click', navigateToLogin);
}

function navigateToLogin() {
    window.location.href = '/login.html';
}

// Add smooth scroll behavior for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});
