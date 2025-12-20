/**
 * 📷 Sony Alpha Media Backup - Frontend Logic
 * Handles UI updates, SSE communication, language switching, and path history
 */

let currentLang = 'cn';
let pathHistory = { sources: [], destinations: [] };
let backupComplete = false;  // Flag to track if backup completed normally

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
        'new-files-lbl': 'newFiles',
        'skipped-lbl': 'skipped',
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
        addLog(t('noFiles'), 'error');
        return;
    }

    // Disable button and show progress
    document.getElementById('start-btn').disabled = true;
    document.getElementById('start-btn').style.display = 'none';
    document.getElementById('pause-btn').style.display = 'inline-flex';
    document.getElementById('stop-btn').style.display = 'inline-flex';
    // Note: confetti overlay element removed, confetti fires directly
    
    // Easter Egg: Confetti
    if (typeof confetti === 'function') {
        const duration = 3 * 1000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

        const randomInRange = (min, max) => Math.random() * (max - min) + min;

        const interval = setInterval(function() {
            const timeLeft = animationEnd - Date.now();

            if (timeLeft <= 0) {
                return clearInterval(interval);
            }

            const particleCount = 50 * (timeLeft / duration);
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
        }, 250);
        
        // Final burst
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#ff5200', '#ffffff', '#ff8a50']
        });
    }
    document.getElementById('progress-area').style.display = 'block';
    document.getElementById('completion-summary').style.display = 'none';
    // Reset log status bar
    const logStatus = document.getElementById('log-status');
    if (logStatus) {
        logStatus.textContent = currentLang === 'cn' ? '正在扫描...' : 'Scanning...';
        logStatus.className = 'log-status-text info';
    }

    // Reset stats
    ['found', 'copied', 'skipped', 'errors'].forEach(k => {
        document.getElementById('stat-' + k).textContent = '0';
    });

    // Reset completion flag
    backupComplete = false;

    // Start SSE connection
    const url = `/stream?source=${encodeURIComponent(source)}&dest=${encodeURIComponent(dest)}&lang=${currentLang}`;
    window.currentEventSource = new EventSource(url);

    window.currentEventSource.onmessage = function (event) {
        try {
            const data = JSON.parse(event.data);
            handleSSEMessage(data);

            if (data.type === 'done' || data.type === 'stopped') {
                backupComplete = true;  // Mark as completed normally
                window.currentEventSource.close();
                showCompletion(data.copied, data.skipped, data.errors, data.total);
                hideControlButtons();
                // Reload history after successful backup
                loadHistory();
            }
        } catch (e) {
            console.error('SSE parse error:', e);
        }
    };

    window.currentEventSource.onerror = function () {
        // Only show error if backup didn't complete normally
        if (!backupComplete) {
            addLog(currentLang === 'en' ? 'Connection error.' : '连接错误。', 'error');
        }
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
        addLog(t('backupPaused'), 'warn');
    } else {
        fetch('/resume', { method: 'POST' });
        pauseBtn.textContent = t('pause');
        pauseBtn.dataset.paused = 'false';
        pauseBtn.classList.remove('btn-success');
        pauseBtn.classList.add('btn-warn');
        addLog(t('backupResumed'), 'info');
    }
}

function stopBackup() {
    if (confirm(t('confirmStop'))) {
        fetch('/stop', { method: 'POST' });
        addLog(t('stoppingBackup'), 'warn');
    }
}

function hideControlButtons() {
    document.getElementById('start-btn').disabled = false;
    document.getElementById('start-btn').style.display = 'inline-flex';
    document.getElementById('pause-btn').style.display = 'none';
    document.getElementById('pause-btn').textContent = t('pause');
    document.getElementById('pause-btn').dataset.paused = 'false';
    document.getElementById('pause-btn').classList.remove('btn-success');
    document.getElementById('pause-btn').classList.add('btn-warn');
    document.getElementById('stop-btn').style.display = 'none';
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
        case 'log':
            addLog(data.message, data.level);
            break;
        case 'stat':
            document.getElementById('stat-' + data.key).textContent = data.value;
            break;
        case 'progress':
            document.getElementById('progress-fill').style.width = data.percent + '%';
            document.getElementById('progress-counts').textContent = data.current + '/' + data.total;
            break;
        case 'batch':
            // Handle batch updates for performance
            if (data.stats) {
                for (const [key, value] of Object.entries(data.stats)) {
                    document.getElementById('stat-' + key).textContent = value;
                }
            }
            if (data.logs) {
                data.logs.forEach(log => addLog(log.message, log.level));
            }
            if (data.progress) {
                document.getElementById('progress-fill').style.width = data.progress.percent + '%';
                document.getElementById('progress-counts').textContent = data.progress.current + '/' + data.progress.total;
                if (data.progress.speed) {
                    document.getElementById('speed-display').textContent = data.progress.speed + ' ' + t('speed');
                }
            }
            break;
    }
}

function addLog(message, level) {
    const logStatus = document.getElementById('log-status');
    if (!logStatus) return;
    
    // Update status bar with latest message
    logStatus.textContent = message;
    logStatus.className = 'log-status-text ' + level;
}

function showCompletion(copied, skipped, errors, total) {
    document.getElementById('progress-area').style.display = 'none';

    const summary = document.getElementById('completion-summary');
    summary.style.display = 'grid';

    const donut = document.getElementById('donut-chart');
    const pctText = document.getElementById('pct-text');

    const successPct = total > 0 ? Math.round((copied / total) * 100) : 0;
    const skipPct = total > 0 ? Math.round((skipped / total) * 100) : 0;

    const g1 = successPct;
    const g2 = successPct + skipPct;

    donut.style.background = `conic-gradient(var(--success) 0% ${g1}%, var(--warn) ${g1}% ${g2}%, var(--error) ${g2}% 100%)`;
    pctText.textContent = successPct + '%';

    document.getElementById('result-copied').textContent = copied;
    document.getElementById('result-skipped').textContent = skipped;

    document.getElementById('start-btn').disabled = false;
}

function resetApp() {
    document.getElementById('completion-summary').style.display = 'none';
    document.getElementById('progress-area').style.display = 'none';
    const logStatus = document.getElementById('log-status');
    if (logStatus) {
        logStatus.textContent = currentLang === 'cn' ? '等待开始...' : 'Ready...';
        logStatus.className = 'log-status-text';
    }
    document.getElementById('speed-display').textContent = '0.0 ' + t('speed');
    ['found', 'copied', 'skipped', 'errors'].forEach(k => {
        document.getElementById('stat-' + k).textContent = '0';
    });
    document.getElementById('start-btn').disabled = false;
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
