/**
 * 📷 Sony Alpha Media Backup - Professional UI Enhancement
 * Cinema Equipment Control Interface with Advanced Interactions
 */

let currentLang = 'cn';
let pathHistory = { sources: [], destinations: [] };
let backupComplete = false;

// Professional equipment startup sequence
function initializeProfessionalInterface() {
    // Simple startup without animations
    const elementsToShow = [
        '.camera-bar',
        '.input-row',
        '.stats-grid',
        '.btn-row'
    ];

    elementsToShow.forEach(selector => {
        const element = document.querySelector(selector);
        if (element) {
            element.style.opacity = '1';
            element.style.transform = 'translateY(0)';
        }
    });

    // Initialize professional equipment effects
    initializeProfessionalEffects();
}

// Reset all colors to initial state
function resetToInitialColors() {
    // Remove dynamic color classes from stat cards
    const statCards = ['found', 'copied', 'skipped', 'errors'];
    statCards.forEach(k => {
        const statCard = document.querySelector(`.stat-card.${k}`);
        if (statCard) {
            // Remove dynamic state classes
            statCard.classList.remove(`has-${k}`);
        }

        const statElement = document.getElementById('stat-' + k);
        if (statElement) {
            // Remove any inline styles
            statElement.style.color = '';
            // Remove updating class
            statElement.classList.remove('updating');
        }
    });

    // Reset input field colors to default state
    document.querySelectorAll('.input-field').forEach(input => {
        input.style.borderColor = '';
        input.style.backgroundColor = '';
    });

    // Reset progress bar colors
    const progressFill = document.getElementById('progress-fill');
    if (progressFill) {
        progressFill.style.backgroundColor = '';
    }

    // Reset connection status indicator to original state
    const appContainer = document.querySelector('.app-container');
    if (appContainer) {
        // Remove the indicator color variable to restore CSS default
        appContainer.style.removeProperty('--indicator-color');
        // Clear any background styles that might have been set
        appContainer.style.background = '';
    }
}

// Professional equipment interactive effects
function initializeProfessionalEffects() {
    // High-performance button ripple effect
    document.querySelectorAll('.btn').forEach(button => {
        button.addEventListener('click', function(e) {
            createRipple(e, this);
        });
    });
}

// High-performance ripple effect
function createRipple(event, button) {
    const ripple = document.createElement('span');
    ripple.className = 'btn-ripple';

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = x + 'px';
    ripple.style.top = y + 'px';

    button.appendChild(ripple);

    // Use animationend event instead of setTimeout for better performance
    ripple.addEventListener('animationend', () => {
        ripple.remove();
    });
}

// Enhanced professional animation for stats updates with dynamic colors
function updateStatWithAnimation(statKey, newValue) {
    const element = document.getElementById('stat-' + statKey);
    if (!element) return;

    const currentValue = parseInt(element.textContent) || 0;
    const targetValue = parseInt(newValue) || 0;

    if (currentValue === targetValue) return;

    // Find parent stat card
    const statCard = element.closest('.stat-card');

    // Add updating class for pulse animation
    element.classList.add('updating');

    // Add dynamic color class based on value
    if (statCard && targetValue > 0) {
        statCard.classList.add(`has-${statKey}`);
    }

    // Professional counter animation with ease-out-quad
    const duration = 400;
    const startTime = performance.now();
    const startValue = currentValue;

    function animate(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Ease-out-quad for smooth deceleration
        const easeProgress = 1 - Math.pow(1 - progress, 2);
        const currentAnimValue = Math.round(startValue + (targetValue - startValue) * easeProgress);

        element.textContent = currentAnimValue;

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            // Ensure final value is exact
            element.textContent = targetValue;
            // Remove updating class after animation
            setTimeout(() => {
                element.classList.remove('updating');
            }, 50);
        }
    }

    requestAnimationFrame(animate);
}

// Global flag to prevent status updates after reset
let isAppReset = false;

// Professional SSE connection status indicator
function showConnectionStatus(status) {
    // Don't change status if app is reset
    if (isAppReset) {
        return;
    }

    // Don't change status if no backup is running (except for connecting state)
    if (!window.currentEventSource && status !== 'connecting') {
        return;
    }

    const appContainer = document.querySelector('.app-container');
    if (!appContainer) return;

    // Only update status during active backup operations
    switch (status) {
        case 'connecting':
            appContainer.style.setProperty('--indicator-color', 'var(--warm-amber)');
            break;
        case 'connected':
            appContainer.style.setProperty('--indicator-color', 'var(--film-green)');
            break;
        case 'error':
            appContainer.style.setProperty('--indicator-color', 'var(--error-red)');
            break;
        default:
            // Don't force a default color - let CSS handle it
            appContainer.style.removeProperty('--indicator-color');
    }
}

function createConnectionIndicator() {
    // The indicator is created via CSS ::before pseudo-element
    // This function serves as a placeholder for the concept
    return document.querySelector('.app-container');
}

// Initialize professional interface on page load
document.addEventListener('DOMContentLoaded', function() {
    initializeProfessionalInterface();

    // Add minimal ripple animation to CSS
    if (!document.querySelector('#professional-animations')) {
        const style = document.createElement('style');
        style.id = 'professional-animations';
        style.textContent = `
            @keyframes ripple {
                to {
                    transform: scale(2);
                    opacity: 0;
                }
            }

            .professional-transition {
                transition: all 0.2s ease;
            }
        `;
        document.head.appendChild(style);
    }
});

// Language data will be injected by the server
const langData = window.LANG_DATA || {};

function t(key) {
    return (langData[currentLang] && langData[currentLang][key]) || key;
}

function toggleLang() {
    currentLang = currentLang === 'en' ? 'cn' : 'en';
    updateUI();
}

function updateUI() {
    const elements = {
        'title': 'title',
        'subtitle': 'subtitle',
        'source-label': 'source',
        'dest-label': 'dest',
        'stat-found-lbl': 'found',
        'stat-copied-lbl': 'copied',
        'stat-skipped-lbl': 'skipped',
        'stat-errors-lbl': 'errors',
        'log-title': 'log',
        'reset-btn': 'reset',
        'start-btn': 'start',
        'lang-btn': 'langSwitch',
        'success-title': 'successTitle',
        'success-desc': 'successDesc',
        'result-found-lbl': 'found',
        'result-copied-lbl': 'copied',
        'result-skipped-lbl': 'skipped',
        'result-errors-lbl': 'errors',
        'cpu-lbl': 'cpuUsage',
        'ram-lbl': 'ramUsage'
    };

    for (const [id, key] of Object.entries(elements)) {
        const el = document.getElementById(id);
        if (el) el.textContent = t(key);
    }

    // Update control buttons text
    updateControlButtonsText();
}

// === Path History ===

async function loadHistory() {
    try {
        const response = await fetch('/history');
        pathHistory = await response.json();
        updateHistoryDropdowns();
    } catch (e) {
        console.log('No history available');
    }
}

function updateHistoryDropdowns() {
    setupDropdown('source-input', 'source-dropdown', pathHistory.sources);
    setupDropdown('dest-input', 'dest-dropdown', pathHistory.destinations);
}

function setupDropdown(inputId, dropdownId, items) {
    const input = document.getElementById(inputId);
    if (!input || items.length === 0) return;

    // Remove existing dropdown if any
    let existing = document.getElementById(dropdownId);
    if (existing) existing.remove();

    // Create dropdown
    const dropdown = document.createElement('div');
    dropdown.id = dropdownId;
    dropdown.className = 'path-dropdown';
    dropdown.style.cssText = `
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        background: rgba(20, 20, 20, 0.98);
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 6px;
        max-height: 150px;
        overflow-y: auto;
        z-index: 100;
        display: none;
        margin-top: 4px;
    `;

    items.forEach(item => {
        const option = document.createElement('div');
        option.className = 'path-option';
        option.textContent = item;
        option.style.cssText = `
            padding: 8px 12px;
            cursor: pointer;
            font-family: 'JetBrains Mono';
            font-size: 0.7rem;
            color: #888;
            border-bottom: 1px solid rgba(255,255,255,0.05);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        `;
        option.onmouseenter = () => option.style.background = 'rgba(255,82,0,0.2)';
        option.onmouseleave = () => option.style.background = 'transparent';
        option.onclick = () => {
            input.value = item;
            dropdown.style.display = 'none';
        };
        dropdown.appendChild(option);
    });

    // Add to input's parent with relative positioning
    const parent = input.parentElement;
    parent.style.position = 'relative';
    parent.appendChild(dropdown);

    // Show/hide dropdown on focus/blur
    input.addEventListener('focus', () => {
        if (items.length > 0) dropdown.style.display = 'block';
    });

    input.addEventListener('blur', () => {
        setTimeout(() => dropdown.style.display = 'none', 200);
    });
}

// === Backup Functions ===

function startBackup() {
    const source = document.getElementById('source-input').value;
    const dest = document.getElementById('dest-input').value;

    if (!source || !dest) {
        alert(t('noFiles'));
        return;
    }

    // Clear reset flag to allow status updates
    isAppReset = false;

    // Professional equipment startup sequence
    const startBtn = document.getElementById('start-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const stopBtn = document.getElementById('stop-btn');
    const btnRow = document.querySelector('.btn-row');

    // Smooth button transition out
    startBtn.style.opacity = '0';
    startBtn.style.transform = 'scale(0.9)';
    startBtn.disabled = true;

    // Add multi-buttons class for proper layout
    btnRow.classList.add('multi-buttons');

    setTimeout(() => {
        startBtn.style.display = 'none';
        pauseBtn.style.display = 'inline-flex';
        stopBtn.style.display = 'inline-flex';

        // Professional slide-in animation for control buttons
        pauseBtn.style.opacity = '0';
        stopBtn.style.opacity = '0';
        pauseBtn.style.transform = 'translateX(-20px)';
        stopBtn.style.transform = 'translateX(20px)';

        requestAnimationFrame(() => {
            pauseBtn.style.opacity = '1';
            stopBtn.style.opacity = '1';
            pauseBtn.style.transform = 'translateX(0)';
            stopBtn.style.transform = 'translateX(0)';
        });
    }, 300);

    // Reduced confetti effect - shorter and more subtle
    if (typeof confetti === 'function') {
        const duration = 1200;
        const animationEnd = Date.now() + duration;
        const defaults = {
            startVelocity: 15,
            spread: 180,
            ticks: 30,
            zIndex: 0,
            colors: ['var(--film-orange)', 'var(--warm-amber)']
        };

        const randomInRange = (min, max) => Math.random() * (max - min) + min;

        const interval = setInterval(function() {
            const timeLeft = animationEnd - Date.now();

            if (timeLeft <= 0) {
                return clearInterval(interval);
            }

            const particleCount = 20 * (timeLeft / duration);
            confetti({
                ...defaults,
                particleCount,
                origin: { x: randomInRange(0.2, 0.4), y: Math.random() - 0.1 }
            });
            confetti({
                ...defaults,
                particleCount,
                origin: { x: randomInRange(0.6, 0.8), y: Math.random() - 0.1 }
            });
        }, 300);

        // Reduced finale burst
        setTimeout(() => {
            confetti({
                particleCount: 30,
                spread: 40,
                origin: { y: 0.6 },
                colors: ['var(--film-orange)', 'var(--warm-amber)']
            });
        }, 200);
    }

    // Professional progress area reveal
    const progressArea = document.getElementById('progress-area');
    const completionSummary = document.getElementById('completion-summary');

    progressArea.style.display = 'block';
    completionSummary.style.display = 'none';
    completionSummary.classList.remove('visible');

    // Trigger smooth transition
    requestAnimationFrame(() => {
        progressArea.classList.add('visible');
    });

    // Professional stats reset with staggered animation
    ['found', 'copied', 'skipped', 'errors'].forEach((key, index) => {
        setTimeout(() => {
            updateStatWithAnimation(key, 0);
        }, index * 50);
    });

    // Reset completion flag
    backupComplete = false;

    // Enhanced SSE connection with professional feedback
    showConnectionStatus('connecting');

    const url = `/stream?source=${encodeURIComponent(source)}&dest=${encodeURIComponent(dest)}&lang=${currentLang}`;
    window.currentEventSource = new EventSource(url);

    window.currentEventSource.onopen = function() {
        showConnectionStatus('connected');
    };

    window.currentEventSource.onmessage = function (event) {
        try {
            const data = JSON.parse(event.data);
            handleSSEMessage(data);

            if (data.type === 'done' || data.type === 'stopped') {
                backupComplete = true;
                window.currentEventSource.close();
                showConnectionStatus('error');  // Red for completed/stopped state
                showCompletion(data.copied, data.skipped, data.errors, data.total);
                hideControlButtons();
                loadHistory();
            }
        } catch (e) {
            console.error('SSE parse error:', e);
        }
    };

    window.currentEventSource.onerror = function () {
        showConnectionStatus('error');
        window.currentEventSource.close();
        hideControlButtons();
    };
}

function pauseBackup() {
    const pauseBtn = document.getElementById('pause-btn');
    const isPaused = pauseBtn.dataset.paused === 'true';

    if (!isPaused) {
        fetch('/pause', { method: 'POST' });
        pauseBtn.textContent = t('resume');
        pauseBtn.dataset.paused = 'true';
        pauseBtn.classList.remove('btn-warn');
        pauseBtn.classList.add('btn-success');
    } else {
        fetch('/resume', { method: 'POST' });
        pauseBtn.textContent = t('pause');
        pauseBtn.dataset.paused = 'false';
        pauseBtn.classList.remove('btn-success');
        pauseBtn.classList.add('btn-warn');
    }
}

function stopBackup() {
    if (confirm(t('confirmStop'))) {
        fetch('/stop', { method: 'POST' });
    }
}

function hideControlButtons() {
    const btnRow = document.querySelector('.btn-row');
    const pauseBtn = document.getElementById('pause-btn');
    const stopBtn = document.getElementById('stop-btn');
    const resetBtn = document.getElementById('reset-btn');
    const startBtn = document.getElementById('start-btn');

    // Smooth fade out of control buttons
    pauseBtn.style.opacity = '0';
    stopBtn.style.opacity = '0';
    pauseBtn.style.transform = 'translateX(-20px)';
    stopBtn.style.transform = 'translateX(20px)';

    setTimeout(() => {
        startBtn.style.display = 'none';
        pauseBtn.style.display = 'none';
        stopBtn.style.display = 'none';

        // Reset pause button state
        pauseBtn.textContent = t('pause');
        pauseBtn.dataset.paused = 'false';
        pauseBtn.classList.remove('btn-success');
        pauseBtn.classList.add('btn-warn');

        // Show reset button with smooth fade in
        resetBtn.style.display = 'inline-flex';
        resetBtn.style.opacity = '0';
        resetBtn.style.transform = 'scale(0.9)';

        requestAnimationFrame(() => {
            resetBtn.style.opacity = '1';
            resetBtn.style.transform = 'scale(1)';
        });

        // Remove multi-buttons class for single button layout
        btnRow.classList.remove('multi-buttons');
    }, 300);

    // Enable no-scroll mode when backup ends for any reason
    document.body.classList.add('no-scroll');

    // Set reset flag since backup is complete - no more status updates needed
    isAppReset = true;
}

function updateControlButtonsText() {
    const pauseBtn = document.getElementById('pause-btn');
    const stopBtn = document.getElementById('stop-btn');
    if (pauseBtn) {
        const isPaused = pauseBtn.dataset.paused === 'true';
        pauseBtn.textContent = isPaused ? t('resume') : t('pause');
    }
    if (stopBtn) {
        stopBtn.textContent = t('stop');
    }
}

function handleSSEMessage(data) {
    switch (data.type) {
        case 'stat':
            // Use enhanced animated counter
            updateStatWithAnimation(data.key, data.value);
            // Announce every 10 files copied
            if (data.key === 'copied' && data.value % 10 === 0 && data.value > 0) {
                announceToScreenReader(`${data.value} ${t('copied')}`);
            }
            break;
        case 'progress':
            // Enhanced progress with professional animation
            const progressFill = document.getElementById('progress-fill');
            const progressCounts = document.getElementById('progress-counts');

            if (progressFill) {
                progressFill.style.width = data.percent + '%';
                // Update aria-valuenow
                progressFill.setAttribute('aria-valuenow', Math.round(data.percent));
            }
            if (progressCounts) {
                progressCounts.textContent = data.current + '/' + data.total;
            }
            break;
        case 'batch':
            // Handle batch updates with enhanced animations
            if (data.stats) {
                for (const [key, value] of Object.entries(data.stats)) {
                    updateStatWithAnimation(key, value);
                }
            }
            if (data.progress) {
                const progressFill = document.getElementById('progress-fill');
                const progressCounts = document.getElementById('progress-counts');
                const speedDisplay = document.getElementById('speed-display');

                if (progressFill) {
                    progressFill.style.width = data.progress.percent + '%';
                    progressFill.setAttribute('aria-valuenow', Math.round(data.progress.percent));
                }
                if (progressCounts) {
                    progressCounts.textContent = data.progress.current + '/' + data.progress.total;
                }
                if (speedDisplay && data.progress.speed) {
                    speedDisplay.textContent = data.progress.speed + ' ' + t('speed');
                }
            }
            break;
        case 'done':
            announceToScreenReader(t('successTitle'), 'assertive');
            break;
        case 'stopped':
            announceToScreenReader('Backup stopped', 'assertive');
            break;
        case 'error':
            announceToScreenReader('Backup error occurred', 'assertive');
            break;
    }
}

function showCompletion(copied, skipped, errors, total) {
    const progressArea = document.getElementById('progress-area');
    const summary = document.getElementById('completion-summary');

    // Fade out progress area
    progressArea.classList.remove('visible');

    setTimeout(() => {
        progressArea.style.display = 'none';
        summary.style.display = 'flex';

        // Trigger smooth fade in
        requestAnimationFrame(() => {
            summary.classList.add('visible');
        });
    }, 400);

    const donut = document.getElementById('donut-chart');
    const pctText = document.getElementById('pct-text');

    const successPct = total > 0 ? Math.round((copied / total) * 100) : 0;
    const skipPct = total > 0 ? Math.round((skipped / total) * 100) : 0;

    const g1 = successPct;
    const g2 = successPct + skipPct;

    donut.style.background = `conic-gradient(var(--success) 0% ${g1}%, var(--warn) ${g1}% ${g2}%, var(--error) ${g2}% 100%)`;
    pctText.textContent = successPct + '%';

    // Update all statistics in the result cards
    document.getElementById('result-found').textContent = total;
    document.getElementById('result-copied').textContent = copied;
    document.getElementById('result-skipped').textContent = skipped;
    document.getElementById('result-errors').textContent = errors;

    // Enable no-scroll mode to prevent scrolling and fit content to screen
    document.body.classList.add('no-scroll');

    // Set reset flag since backup is complete
    isAppReset = true;
}

function resetApp() {
    // Set reset flag to prevent any further status updates
    isAppReset = true;

    const completionSummary = document.getElementById('completion-summary');
    const progressArea = document.getElementById('progress-area');
    const resetBtn = document.getElementById('reset-btn');
    const startBtn = document.getElementById('start-btn');
    const btnRow = document.querySelector('.btn-row');

    // Smooth fade out of completion summary
    completionSummary.classList.remove('visible');

    setTimeout(() => {
        // Hide completion and progress areas
        completionSummary.style.display = 'none';
        progressArea.style.display = 'none';
        progressArea.classList.remove('visible');

        // Remove no-scroll mode to restore normal scrolling
        document.body.classList.remove('no-scroll');
    }, 500);

    // Close any existing event source FIRST to prevent further status updates
    if (window.currentEventSource) {
        window.currentEventSource.close();
        delete window.currentEventSource;
    }

    // Reset backup state flag
    backupComplete = false;

    // Now reset all colors to initial state
    resetToInitialColors();

    // Reset speed display
    document.getElementById('speed-display').textContent = '0.0 ' + t('speed');

    // Reset progress bar
    const progressFill = document.getElementById('progress-fill');
    const progressCounts = document.getElementById('progress-counts');
    if (progressFill) progressFill.style.width = '0%';
    if (progressCounts) progressCounts.textContent = '0/0';

    // Reset all statistics to zero
    ['found', 'copied', 'skipped', 'errors'].forEach(k => {
        const statElement = document.getElementById('stat-' + k);
        if (statElement) {
            statElement.textContent = '0';
        }
    });

    // Smooth button transition back to start
    resetBtn.style.opacity = '0';
    resetBtn.style.transform = 'scale(0.9)';

    setTimeout(() => {
        resetBtn.style.display = 'none';
        startBtn.style.display = 'inline-flex';
        startBtn.disabled = false;
        startBtn.style.opacity = '0';
        startBtn.style.transform = 'scale(0.9)';

        requestAnimationFrame(() => {
            startBtn.style.opacity = '1';
            startBtn.style.transform = 'scale(1)';
        });

        document.getElementById('pause-btn').style.display = 'none';
        document.getElementById('stop-btn').style.display = 'none';

        // Remove multi-buttons class for single button layout
        btnRow.classList.remove('multi-buttons');
    }, 300);

    // Reset pause button state and colors
    const pauseBtn = document.getElementById('pause-btn');
    pauseBtn.textContent = t('pause');
    pauseBtn.dataset.paused = 'false';
    pauseBtn.classList.remove('btn-success');
    pauseBtn.classList.add('btn-warn');

    console.log('App reset to initial state with original colors');
}

// === System Monitoring ===
async function updateSystemStats() {
    try {
        const response = await fetch('/system-stats');
        const data = await response.json();
        
        const cpuBar = document.getElementById('cpu-bar');
        const cpuVal = document.getElementById('cpu-val');
        const memBar = document.getElementById('mem-bar');
        const memVal = document.getElementById('mem-val');
        
        if (cpuBar) cpuBar.style.width = data.cpu + '%';
        if (cpuVal) cpuVal.textContent = Math.round(data.cpu) + '%';
        if (memBar) memBar.style.width = data.mem + '%';
        if (memVal) memVal.textContent = Math.round(data.mem) + '%';
        
    } catch (e) {
        console.error('Failed to fetch system stats');
    }
}

// === Init ===
document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
    // Poll system stats every 2 seconds
    updateSystemStats();
    setInterval(updateSystemStats, 2000);

    // Button Listeners
    document.getElementById('start-btn')?.addEventListener('click', startBackup);
    document.getElementById('reset-btn')?.addEventListener('click', resetApp);
    document.getElementById('pause-btn')?.addEventListener('click', pauseBackup);
    document.getElementById('stop-btn')?.addEventListener('click', stopBackup);
    
    // Initial UI update
    updateUI();
});

/* ============================================
   KEYBOARD NAVIGATION
   ============================================ */

// Setup keyboard shortcuts
function setupKeyboardNavigation() {
    document.addEventListener('keydown', (e) => {
        // Escape: Stop backup or close modal
        if (e.key === 'Escape') {
            if (window.currentEventSource && !backupComplete) {
                if (confirm(t('confirmStop'))) {
                    stopBackup();
                }
            }
        }

        // Space: Pause/Resume backup
        if (e.key === ' ' && window.currentEventSource) {
            const pauseBtn = document.getElementById('pause-btn');
            if (pauseBtn && pauseBtn.style.display !== 'none' && 
                !document.activeElement.classList.contains('input-field')) {
                e.preventDefault();
                pauseBackup();
            }
        }

        // Ctrl/Cmd + Enter: Start backup
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            const startBtn = document.getElementById('start-btn');
            if (startBtn && !startBtn.disabled && startBtn.style.display !== 'none') {
                e.preventDefault();
                startBackup();
            }
        }

        // Tab: Trap focus in modal during completion
        if (e.key === 'Tab' && document.body.classList.contains('no-scroll')) {
            handleModalTab(e);
        }
    });
}

// Handle Tab key in modal
function handleModalTab(e) {
    const modal = document.getElementById('completion-summary');
    if (!modal || modal.style.display === 'none') return;

    const focusableElements = modal.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );

    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (e.shiftKey && document.activeElement === firstElement) {
        e.preventDefault();
        lastElement.focus();
    } else if (!e.shiftKey && document.activeElement === lastElement) {
        e.preventDefault();
        firstElement.focus();
    }
}

/* ============================================
   SCREEN READER ANNOUNCEMENTS
   ============================================ */

// Announce to screen reader
function announceToScreenReader(message, priority = 'polite') {
    const announcement = document.createElement('div');
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-live', priority);
    announcement.setAttribute('aria-atomic', 'true');
    announcement.classList.add('sr-only');
    announcement.textContent = message;

    document.body.appendChild(announcement);

    setTimeout(() => {
        announcement.remove();
    }, 1000);
}

// Initialize keyboard navigation on load
document.addEventListener('DOMContentLoaded', () => {
    setupKeyboardNavigation();
});

/* ============================================
   URL PARAMETER HANDLING (for tray integration)
   ============================================ */

// Check URL params for pre-filled source from SD card detection
function checkUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const source = params.get('source');
    const dest = params.get('dest');
    
    if (source) {
        const sourceInput = document.getElementById('source-input');
        if (sourceInput) {
            sourceInput.value = decodeURIComponent(source);
            // Flash the input to draw attention
            sourceInput.classList.add('highlight-detected');
            setTimeout(() => {
                sourceInput.classList.remove('highlight-detected');
            }, 3000);
        }
    }
    
    if (dest) {
        const destInput = document.getElementById('dest-input');
        if (destInput) {
            destInput.value = decodeURIComponent(dest);
        }
    }
    
    // Auto-start if both are provided and autostart=true
    if (params.get('autostart') === 'true' && source) {
        setTimeout(() => {
            announceToScreenReader('Auto-starting backup from detected SD card');
            startBackup();
        }, 1000);
    }
    
    // Clear URL params after processing (clean URL)
    if (source || dest) {
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}

// Initialize URL params check on load
document.addEventListener('DOMContentLoaded', () => {
    checkUrlParams();
});
