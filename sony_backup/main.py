"""
📷 Sony Alpha Media Backup - Optimized Version
Fast, efficient media backup with real-time progress

启动: uv run python main.py
访问: http://127.0.0.1:5001
"""

import os
import json
import base64
import time

from fasthtml.common import *
from starlette.responses import StreamingResponse, JSONResponse
from starlette.staticfiles import StaticFiles
from monsterui.all import *

from .config import (
    PORT,
    HOST,
    BASE_DIR,
    PACKAGE_DIR,
    STATIC_DIR,
    BG_IMAGE_PATH,
    TEST_SOURCE,
    TEST_DEST,
    HISTORY_FILE,
    MAX_HISTORY,
    BATCH_SIZE,
)
from .lang import LANG
from .engine import backup_engine


# === History Management ===
def load_history() -> dict:
    """Load path history from JSON file"""
    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE, "r") as f:
                return json.load(f)
        except:
            pass
    return {"sources": [], "destinations": []}


def save_history(source: str, dest: str):
    """Save paths to history"""
    history = load_history()

    # Add to sources if not exists
    if source and source not in history["sources"]:
        history["sources"].insert(0, source)
        history["sources"] = history["sources"][:MAX_HISTORY]

    # Add to destinations if not exists
    if dest and dest not in history["destinations"]:
        history["destinations"].insert(0, dest)
        history["destinations"] = history["destinations"][:MAX_HISTORY]

    with open(HISTORY_FILE, "w") as f:
        json.dump(history, f, indent=2)


# === Background Image ===
def get_bg_css():
    try:
        if os.path.exists(BG_IMAGE_PATH):
            with open(BG_IMAGE_PATH, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("utf-8")
                return f"url('data:image/png;base64,{b64}')"
    except:
        pass
    return "#050505"


BG_CSS_VALUE = get_bg_css()

# === SVG Icons ===
svg_camera = """<svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M12 10.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zm0 5.2a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/><path d="M20 5h-3.17L15 3H9L7.17 5H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 14H4V7h4.05l1.83-2h4.24l1.83 2H20v12z"/></svg>"""
svg_sd = """<svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M18 2h-8L4 8v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 6h-2V4h2v4zm-3 0h-2V4h2v4zm-3 0H9V4h2v4z"/></svg>"""
svg_hdd = """<svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M2 20h20v-4H2v4zm2-3h2v2H4v-2zM2 4v4h20V4H2zm4 3H4V5h2v2zm-4 7h20v-4H2v4zm2-3h2v2H4v-2z"/></svg>"""
svg_check = """<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#69E299" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>"""

# === Cache Busting ===
CACHE_VERSION = str(int(time.time()))

# === App Setup ===
app, rt = fast_app(
    hdrs=[
        Theme.slate.headers(),
        Link(rel="stylesheet", href=f"/static/styles.css?v={CACHE_VERSION}"),
        Style(f"body {{ background-image: {BG_CSS_VALUE}; }}"),
        Script(f"window.LANG_DATA = {json.dumps(LANG)};"),  # Scripts
        Script(
            src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js"
        ),
        Script(src=f"/static/app.js?v={int(time.time())}", defer=True),
        Title(LANG["en"]["title"]),
    ]
)

# Mount static files
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# === Routes ===


@rt("/")
def get_index():
    return Div(
        # Camera-style header
        Div(
            Div(
                Div(NotStr(svg_camera), cls="camera-icon"),
                Div(
                    H1("PRO MEDIA ARCHIVE", id="title"),
                    P("Professional Media Offload", id="subtitle"),
                    cls="brand-text",
                ),
                cls="brand",
            ),
            Button(
                "中文",
                cls="lang-btn",
                id="lang-btn",
                onclick="toggleLang()",
                **{"aria-label": "Switch language between English and Chinese"},
            ),
            cls="camera-bar",
        ),
        # Input Cards
        Div(
            Div(
                Div(
                    Div(NotStr(svg_sd), cls="icon-box icon-source"),
                    Span("Source Media", cls="input-label", id="source-label"),
                    cls="input-header",
                ),
                Input(
                    id="source-input",
                    cls="input-field",
                    value=TEST_SOURCE,
                    **{
                        "aria-label": "Source media path",
                        "aria-required": "true",
                        "aria-describedby": "source-label",
                    },
                ),
                cls="input-card",
            ),
            Div(
                Div(
                    Div(NotStr(svg_hdd), cls="icon-box icon-dest"),
                    Span("Backup Drive", cls="input-label", id="dest-label"),
                    cls="input-header",
                ),
                Input(
                    id="dest-input",
                    cls="input-field",
                    value=TEST_DEST,
                    **{
                        "aria-label": "Backup destination path",
                        "aria-required": "true",
                        "aria-describedby": "dest-label",
                    },
                ),
                cls="input-card",
            ),
            cls="input-row",
        ),
        # Stats Grid with ARIA labels
        Div(
            Div(
                Div("📊", cls="stat-icon", **{"aria-hidden": "true"}),
                Div(
                    "0",
                    id="stat-found",
                    cls="stat-val",
                    **{"aria-live": "polite", "aria-atomic": "true"},
                ),
                Div("Found", id="stat-found-lbl", cls="stat-lbl"),
                cls="stat-card found",
                role="status",
                **{"aria-label": "Files found counter"},
            ),
            Div(
                Div("✅", cls="stat-icon", **{"aria-hidden": "true"}),
                Div(
                    "0",
                    id="stat-copied",
                    cls="stat-val",
                    style="color:var(--success)",
                    **{"aria-live": "polite", "aria-atomic": "true"},
                ),
                Div("Copied", id="stat-copied-lbl", cls="stat-lbl"),
                cls="stat-card copied",
                role="status",
                **{"aria-label": "Files copied counter"},
            ),
            Div(
                Div("⏭️", cls="stat-icon", **{"aria-hidden": "true"}),
                Div(
                    "0",
                    id="stat-skipped",
                    cls="stat-val",
                    style="color:var(--warn)",
                    **{"aria-live": "polite", "aria-atomic": "true"},
                ),
                Div("Skipped", id="stat-skipped-lbl", cls="stat-lbl"),
                cls="stat-card skipped",
                role="status",
                **{"aria-label": "Files skipped counter"},
            ),
            Div(
                Div("❌", cls="stat-icon", **{"aria-hidden": "true"}),
                Div(
                    "0",
                    id="stat-errors",
                    cls="stat-val",
                    style="color:var(--error)",
                    **{"aria-live": "polite", "aria-atomic": "true"},
                ),
                Div("Errors", id="stat-errors-lbl", cls="stat-lbl"),
                cls="stat-card errors",
                role="status",
                **{"aria-label": "Files with errors counter"},
            ),
            cls="stats-grid",
        ),
        # System Stats
        Div(
            Div(
                Span("CPU Usage", cls="sys-lbl", id="cpu-lbl"),
                Div(Div(id="cpu-bar", cls="sys-bar-fill"), cls="sys-bar-bg"),
                Span("0%", id="cpu-val", cls="sys-val"),
                cls="sys-stat-item",
            ),
            Div(
                Span("RAM Usage", cls="sys-lbl", id="ram-lbl"),
                Div(Div(id="mem-bar", cls="sys-bar-fill"), cls="sys-bar-bg"),
                Span("0%", id="mem-val", cls="sys-val"),
                cls="sys-stat-item",
            ),
            cls="system-stats-panel",
        ),
        # Progress Area
        Div(
            Div(
                Div(
                    id="progress-fill",
                    cls="progress-bar-fg",
                    role="progressbar",
                    **{
                        "aria-valuenow": "0",
                        "aria-valuemin": "0",
                        "aria-valuemax": "100",
                        "aria-label": "Backup progress percentage",
                    },
                ),
                cls="progress-bar-bg",
            ),
            Div(
                Span("Transferring...", id="transfer-status"),
                Div(
                    Span(
                        "0.0 MB/s",
                        id="speed-display",
                        style="color:var(--sony-orange); font-weight:bold; margin-right:10px;",
                    ),
                    Span("0/0", id="progress-counts"),
                    style="display:flex; align-items:center;",
                ),
                cls="progress-meta",
            ),
            cls="progress-area",
            id="progress-area",
        ),
        # Completion Summary
        Div(
            # Header: Centered donut chart and title
            Div(
                Div(
                    Div(
                        Div(
                            Div("0%", id="pct-text", cls="d-pct"),
                            Div("Success", cls="d-sub"),
                            cls="d-content",
                        ),
                        id="donut-chart",
                        cls="donut",
                    ),
                    cls="chart-card",
                ),
                Div(
                    Div(NotStr(svg_check), cls="success-icon"),
                    Div("Backup Successful", cls="success-title", id="success-title"),
                    Div(
                        "All files verified and transferred securely.",
                        cls="success-desc",
                        id="success-desc",
                    ),
                    Div(cls="success-stats"),  # Keep for compatibility but hidden
                    cls="success-card",
                ),
                cls="completion-header",
            ),
            # Stats Grid: 4 cards with statistics
            Div(
                Div(
                    Div("📊", cls="result-stat-icon"),
                    Div("0", id="result-found", cls="result-stat-val"),
                    Div("Found", id="result-found-lbl", cls="result-stat-lbl"),
                    cls="result-stat-card",
                ),
                Div(
                    Div("✅", cls="result-stat-icon"),
                    Div(
                        "0", id="result-copied", cls="result-stat-val", style="color:var(--success)"
                    ),
                    Div("Copied", id="result-copied-lbl", cls="result-stat-lbl"),
                    cls="result-stat-card",
                ),
                Div(
                    Div("⏭️", cls="result-stat-icon"),
                    Div("0", id="result-skipped", cls="result-stat-val", style="color:var(--warn)"),
                    Div("Skipped", id="result-skipped-lbl", cls="result-stat-lbl"),
                    cls="result-stat-card",
                ),
                Div(
                    Div("❌", cls="result-stat-icon"),
                    Div("0", id="result-errors", cls="result-stat-val", style="color:var(--error)"),
                    Div("Errors", id="result-errors-lbl", cls="result-stat-lbl"),
                    cls="result-stat-card",
                ),
                cls="completion-stats-grid",
            ),
            cls="completion-summary",
            id="completion-summary",
        ),
        # Action Buttons
        Div(
            Button(
                "Reset",
                cls="btn",
                onclick="resetApp()",
                id="reset-btn",
                style="display:none",
                **{"aria-label": "Reset backup interface to initial state"},
            ),
            Button(
                "⏸ Pause",
                cls="btn btn-warn",
                id="pause-btn",
                onclick="pauseBackup()",
                style="display:none",
                **{"aria-label": "Pause backup process", "aria-pressed": "false"},
            ),
            Button(
                "⏹ Stop",
                cls="btn btn-danger",
                id="stop-btn",
                onclick="stopBackup()",
                style="display:none",
                **{"aria-label": "Stop backup process permanently"},
            ),
            Button(
                "Start Backup",
                cls="btn btn-primary",
                id="start-btn",
                onclick="startBackup()",
                **{
                    "aria-label": "Start backup process from source to destination",
                    "aria-describedby": "source-input dest-input",
                },
            ),
            cls="btn-row",
        ),
        cls="app-container",
    )


# === SEE Helpers ===


def sse_msg(data: dict) -> str:
    """Format SSE message"""
    return f"data: {json.dumps(data)}\n\n"


async def stream_backup_wrapper(source: str, dest: str, lang: str):
    """Wrapper to format engine generator output to SSE string"""
    print(f"DEBUG: SSE Stream started for source: {source}")
    try:
        async for msg in backup_engine.backup_generator(source, dest, lang):
            yield sse_msg(msg)
    except Exception as e:
        print(f"DEBUG: Generator Error: {e}")
        yield sse_msg({"type": "log", "message": f"Error: {str(e)}", "level": "error"})
    print("DEBUG: SSE Stream ended")


@rt("/stream")
async def stream_backup(source: str, dest: str, lang: str = "en"):
    print(f"DEBUG: GET /stream?source={source}&dest={dest}")
    # Save paths to history when backup starts
    save_history(source, dest)
    return StreamingResponse(
        stream_backup_wrapper(source, dest, lang), media_type="text/event-stream"
    )


@rt("/history")
def fetch_history():
    """API to get saved path history"""
    history = load_history()
    return JSONResponse(history)


@rt("/pause")
def post():
    """Pause backup"""
    backup_engine.state.pause()
    return JSONResponse({"status": "paused"})


@rt("/resume")
def post():
    """Resume backup"""
    backup_engine.state.resume()
    return JSONResponse({"status": "running"})


@rt("/stop")
def post():
    """Stop backup"""
    backup_engine.state.stop()
    return JSONResponse({"status": "stopped"})


@rt("/status")
def get_backup_status():
    """Get backup status"""
    return JSONResponse(
        {
            "is_running": backup_engine.state.is_running,
            "is_paused": backup_engine.state.is_paused,
            "is_stopped": backup_engine.state.is_stopped,
        }
    )


@rt("/system-stats")
def get_sys_stats():
    """Get real-time system resource stats"""
    import psutil

    cpu = psutil.cpu_percent()
    mem = psutil.virtual_memory().percent
    return JSONResponse({"cpu": cpu, "mem": mem})


@rt("/favicon.ico")
def get_favicon():
    """Serve favicon"""
    return Response(svg_camera, media_type="image/svg+xml")


# === Main ===

if __name__ == "__main__":
    import uvicorn
    import webbrowser
    import threading

    url = f"http://127.0.0.1:{PORT}"

    # Open browser after a short delay to let server start
    def open_browser():
        import time

        time.sleep(1)
        webbrowser.open(url)

    threading.Thread(target=open_browser, daemon=True).start()

    # Only reload on core script changes, ignore data and logs.
    print(f"Starting server on {HOST}:{PORT} with refined reload rules...")
    print(f"Opening browser at {url}")
    uvicorn.run(
        "sony_backup.main:app",
        host=HOST,
        port=PORT,
        reload=True,
        reload_dirs=[PACKAGE_DIR, STATIC_DIR, BASE_DIR],
        reload_excludes=[
            "path_history.json",
            "backup.log",
            "test_env/*",
            "docs/archive/*",
            "sony-backup-tauri/*",
        ],
    )
