"""
📷 Sony Alpha Media Backup - Optimized Version
Fast, efficient media backup with real-time progress

启动: uv run python main.py
访问: http://127.0.0.1:5001
"""

import os
import shutil
import datetime
import asyncio
import json
import base64
from concurrent.futures import ThreadPoolExecutor

from fasthtml.common import *
from starlette.responses import StreamingResponse, JSONResponse
from starlette.staticfiles import StaticFiles
from monsterui.all import *

from config import (
    PORT, HOST, BASE_DIR, STATIC_DIR, BG_IMAGE_PATH,
    SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS, BATCH_SIZE, MAX_PROGRESS_UPDATES,
    TEST_SOURCE, TEST_DEST, HISTORY_FILE, MAX_HISTORY
)
from lang import LANG

# === History Management ===
def load_history() -> dict:
    """Load path history from JSON file"""
    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE, 'r') as f:
                return json.load(f)
        except:
            pass
    return {'sources': [], 'destinations': []}

def save_history(source: str, dest: str):
    """Save paths to history"""
    history = load_history()
    
    # Add to sources if not exists
    if source and source not in history['sources']:
        history['sources'].insert(0, source)
        history['sources'] = history['sources'][:MAX_HISTORY]
    
    # Add to destinations if not exists
    if dest and dest not in history['destinations']:
        history['destinations'].insert(0, dest)
        history['destinations'] = history['destinations'][:MAX_HISTORY]
    
    with open(HISTORY_FILE, 'w') as f:
        json.dump(history, f, indent=2)

# === Thread Pool for Async File Operations ===
executor = ThreadPoolExecutor(max_workers=4)

# === Background Image ===
def get_bg_css():
    try:
        if os.path.exists(BG_IMAGE_PATH):
            with open(BG_IMAGE_PATH, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("utf-8")
                return f"url('data:image/png;base64,{b64}')"
    except: pass
    return "#050505"

BG_CSS_VALUE = get_bg_css()

# === SVG Icons ===
svg_camera = """<svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M12 10.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zm0 5.2a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/><path d="M20 5h-3.17L15 3H9L7.17 5H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 14H4V7h4.05l1.83-2h4.24l1.83 2H20v12z"/></svg>"""
svg_sd = """<svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M18 2h-8L4 8v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 6h-2V4h2v4zm-3 0h-2V4h2v4zm-3 0H9V4h2v4z"/></svg>"""
svg_hdd = """<svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M2 20h20v-4H2v4zm2-3h2v2H4v-2zM2 4v4h20V4H2zm4 3H4V5h2v2zm-4 7h20v-4H2v4zm2-3h2v2H4v-2z"/></svg>"""
svg_check = """<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#69E299" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>"""

# === Cache Busting ===
import time
CACHE_VERSION = str(int(time.time()))

# === App Setup ===
app, rt = fast_app(
    hdrs=[
        Theme.slate.headers(),
        Link(rel="stylesheet", href=f"/static/styles.css?v={CACHE_VERSION}"),
        Style(f"body {{ background-image: {BG_CSS_VALUE}; }}"),
        Script(f"window.LANG_DATA = {json.dumps(LANG)};"),
        Script(src=f"/static/app.js?v={CACHE_VERSION}", defer=True),
    ]
)

# Mount static files
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# === Routes ===

@rt("/")
def get():
    return Div(
        # Camera-style header
        Div(
            Div(
                Div(NotStr(svg_camera), cls="camera-icon"),
                Div(H1("SONY ALPHA ARCHIVE", id="title"), P("Professional Media Offload", id="subtitle"), cls="brand-text"),
                cls="brand"
            ),
            Button("中文", cls="lang-btn", id="lang-btn", onclick="toggleLang()"),
            cls="camera-bar"
        ),

        # Input Cards
        Div(
            Div(
                Div(Div(NotStr(svg_sd), cls="icon-box icon-source"), Span("Source Media", cls="input-label", id="source-label"), cls="input-header"),
                Input(id="source-input", cls="input-field", value=TEST_SOURCE),
                cls="input-card"
            ),
            Div(
                Div(Div(NotStr(svg_hdd), cls="icon-box icon-dest"), Span("Backup Drive", cls="input-label", id="dest-label"), cls="input-header"),
                Input(id="dest-input", cls="input-field", value=TEST_DEST),
                cls="input-card"
            ),
            cls="input-row"
        ),

        # Stats Grid
        Div(
            Div(Div("📊", cls="stat-icon"), Div("0", id="stat-found", cls="stat-val"), Div("Found", id="stat-found-lbl", cls="stat-lbl"), cls="stat-card found"),
            Div(Div("✅", cls="stat-icon"), Div("0", id="stat-copied", cls="stat-val", style="color:var(--success)"), Div("Copied", id="stat-copied-lbl", cls="stat-lbl"), cls="stat-card copied"),
            Div(Div("⏭️", cls="stat-icon"), Div("0", id="stat-skipped", cls="stat-val", style="color:var(--warn)"), Div("Skipped", id="stat-skipped-lbl", cls="stat-lbl"), cls="stat-card skipped"),
            Div(Div("❌", cls="stat-icon"), Div("0", id="stat-errors", cls="stat-val", style="color:var(--error)"), Div("Errors", id="stat-errors-lbl", cls="stat-lbl"), cls="stat-card errors"),
            cls="stats-grid"
        ),

        # Progress Area
        Div(
            Div(Div(id="progress-fill", cls="progress-bar-fg"), cls="progress-bar-bg"),
            Div(Span("Transferring..."), Span("0/0", id="progress-counts"), cls="progress-meta"),
            cls="progress-area", id="progress-area"
        ),

        # Completion Summary
        Div(
            Div(Div(Div(Div("0%", id="pct-text", cls="d-pct"), Div("Success", cls="d-sub"), cls="d-content"), id="donut-chart", cls="donut"), cls="chart-card"),
            Div(
                Div(NotStr(svg_check), cls="success-icon"),
                Div("Backup Successful", cls="success-title", id="success-title"),
                Div("All files verified and transferred securely.", cls="success-desc", id="success-desc"),
                Div(
                    Div(Span(id="result-copied", cls="success-stat-val"), Div("New Files", cls="success-stat-lbl", id="new-files-lbl"), cls="success-stat"),
                    Div(style="width:1px; height:28px; background:rgba(255,255,255,0.1)"),
                    Div(Span(id="result-skipped", cls="success-stat-val", style="color:var(--warn)"), Div("Skipped", cls="success-stat-lbl", id="skipped-lbl"), cls="success-stat"),
                    cls="success-stats"
                ),
                cls="success-card"
            ),
            cls="completion-summary", id="completion-summary"
        ),

        # Activity Log
        Div(
            Div(Span(">_ Activity Log", id="log-title"), Div(Div(cls="live-dot"), Span("LIVE"), cls="live-indicator"), cls="log-header"),
            Div(id="log-rows", cls="log-body"),
            cls="log-window"
        ),

        # Action Buttons
        Div(
            Button("Reset", cls="btn", onclick="resetApp()", id="reset-btn"),
            Button("Start Backup", cls="btn btn-primary", id="start-btn", onclick="startBackup()"),
            cls="btn-row"
        ),
        
        cls="app-container"
    )

# === Optimized File Operations ===

def scan_files(source: str) -> list:
    """Scan source directory for media files (optimized with os.scandir)"""
    files = []
    extensions = SUPPORTED_EXTENSIONS
    
    for subdir in SOURCE_SUBDIRS:
        path = os.path.join(source, subdir)
        if not os.path.exists(path):
            continue
            
        for root, _, filenames in os.walk(path):
            for filename in filenames:
                ext = os.path.splitext(filename)[1].lower()
                if ext in extensions:
                    files.append(os.path.join(root, filename))
    
    return files

def get_existing_files(dest: str) -> set:
    """Pre-scan destination to get existing files (for fast skip check)"""
    existing = set()
    if os.path.exists(dest):
        for root, _, filenames in os.walk(dest):
            existing.update(filenames)
    return existing

def copy_file_sync(src: str, dst: str) -> bool:
    """Synchronous file copy (runs in thread pool)"""
    try:
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
        return True
    except:
        return False

async def copy_file_async(src: str, dst: str) -> bool:
    """Async wrapper for file copy using thread pool"""
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(executor, copy_file_sync, src, dst)

# === SSE Streaming ===

def sse_msg(data: dict) -> str:
    """Format SSE message"""
    return f"data: {json.dumps(data)}\n\n"

async def stream_backup(source: str, dest: str, lang: str):
    """Optimized backup stream with batch processing"""
    L = LANG.get(lang, LANG['en'])
    
    # Scan files
    yield sse_msg({'type': 'log', 'message': f"{L['scanning']} {source}...", 'level': 'info'})
    
    files = scan_files(source)
    total = len(files)
    
    yield sse_msg({'type': 'stat', 'key': 'found', 'value': total})
    yield sse_msg({'type': 'log', 'message': f"{L['indexComplete']} {total} {L['assetsFound']}", 'level': 'success'})
    
    if total == 0:
        yield sse_msg({'type': 'log', 'message': L['noFiles'], 'level': 'warn'})
        yield sse_msg({'type': 'done', 'copied': 0, 'skipped': 0, 'errors': 0, 'total': 0})
        return

    # Pre-scan existing files for fast skip check
    existing_files = get_existing_files(dest)
    
    yield sse_msg({'type': 'log', 'message': f"{L['initTransfer']} {os.path.basename(dest)}", 'level': 'info'})
    
    # Calculate progress update interval
    update_interval = max(1, total // MAX_PROGRESS_UPDATES)
    
    copied, skipped, errors = 0, 0, 0
    batch_logs = []
    
    for i, fp in enumerate(files):
        fname = os.path.basename(fp)
        
        # Fast skip check using pre-scanned set
        if fname in existing_files:
            skipped += 1
            batch_logs.append({'message': f"{L['skip']} {fname}", 'level': 'warn'})
        else:
            # Get target path
            try:
                mt = os.path.getmtime(fp)
                dt = datetime.datetime.fromtimestamp(mt)
                target_path = os.path.join(dest, dt.strftime("%Y"), dt.strftime("%Y-%m-%d"), fname)
                
                # Async copy
                success = await copy_file_async(fp, target_path)
                if success:
                    copied += 1
                    existing_files.add(fname)  # Add to set for future skip checks
                    batch_logs.append({'message': f"{L['copy']} {fname}", 'level': 'success'})
                else:
                    errors += 1
                    batch_logs.append({'message': f"{L['error']} {fname}", 'level': 'error'})
            except Exception as e:
                errors += 1
                batch_logs.append({'message': f"{L['error']} {fname}", 'level': 'error'})
        
        # Send batch update at intervals
        if (i + 1) % update_interval == 0 or i == total - 1:
            pct = int(((i + 1) / total) * 100)
            
            # Send batch message
            yield sse_msg({
                'type': 'batch',
                'stats': {'copied': copied, 'skipped': skipped, 'errors': errors},
                'logs': batch_logs[-5:],  # Only send last 5 logs per batch
                'progress': {'percent': pct, 'current': i + 1, 'total': total}
            })
            
            batch_logs = []  # Clear batch
            await asyncio.sleep(0.01)  # Minimal delay

    yield sse_msg({'type': 'log', 'message': L['complete'], 'level': 'success'})
    await asyncio.sleep(0.3)
    yield sse_msg({'type': 'done', 'copied': copied, 'skipped': skipped, 'errors': errors, 'total': total})

@rt("/stream")
async def get(source: str, dest: str, lang: str = "en"):
    # Save paths to history when backup starts
    save_history(source, dest)
    return StreamingResponse(stream_backup(source, dest, lang), media_type="text/event-stream")

@rt("/history")
def get():
    """API to get saved path history"""
    history = load_history()
    return JSONResponse(history)

# === Main ===

if __name__ == "__main__":
    serve(port=PORT)
