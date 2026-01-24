# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **Sony Alpha camera media backup tool** - a production-ready Python web application with bilingual UI (English/Chinese) that provides secure, high-performance backup with real-time progress monitoring and data integrity verification.

**Core Technology Stack:**
- Backend: FastHTML 0.12+ with Starlette ASGI
- Frontend: Vanilla JS with MonsterUI (CSS-in-JS)
- Async: asyncio with ThreadPoolExecutor worker pool
- Integrity: xxHash64 checksums with exponential backoff retries
- Package Manager: uv (not pip)

## Common Development Commands

### Quick Start
```bash
# Install dependencies
uv sync

# Start development server (auto-opens browser at http://127.0.0.1:5001)
just dev
# OR: uv run python main.py

# Generate test data environment
uv run python scripts/create_test_data.py
```

### Testing & Quality Assurance
```bash
# Run all tests
just test
# OR: uv run pytest tests/ -v

# Run tests with coverage
just test-cov
# OR: uv run pytest tests/ -v --cov=. --cov-report=term-missing

# Run single test file
uv run pytest tests/test_engine.py -v

# Format and lint code
just fmt
just lint-fix
just typecheck

# Run all quality checks
just check-all
```

### Build & Deployment
```bash
# Build executable with PyInstaller
just build
# OR: uv run pyinstaller sony_backup.spec --noconfirm

# Clean build artifacts
just clean
```

### Development Utilities
```bash
# View real-time logs
just log
# OR: tail -f backup.log

# Clear logs
just log-clear

# Reset test environment
just reset-test
```

## Architecture Overview

### Application Structure
```
main.py          # FastHTML web server with SSE routes
engine.py        # Core backup engine with async worker pool
config.py        # Dynamic configuration with hardware auto-tuning
lang.py          # i18n support (EN/CN language switching)
run.py           # Multi-mode entry point (Web/Tray)
assets/          # Brand assets (icons, backgrounds)
docs/            # Documentation and archived projects
scripts/         # Utility and automation scripts
static/
├── app.js       # Frontend SSE client with real-time UI updates
└── styles.css   # Camera-themed UI with glassmorphism design
sony-backup-tauri/ # Next-gen Tauri desktop application
tests/           # pytest unit tests
```

### Key Architectural Patterns

**1. Async Producer-Consumer Model** (`engine.py`)
- `BackupEngine` uses `asyncio.Queue` with worker pool
- Concurrent file operations via `ThreadPoolExecutor`
- Configurable worker count based on CPU cores (max 16)
- Supports pause/resume/stop through `BackupState` management

**2. Real-time Communication** (`main.py`)
- Server-Sent Events (SSE) at `/stream` for live progress updates
- Batched updates (configurable via `BATCH_SIZE`) to prevent UI flooding
- Frontend JavaScript maintains persistent SSE connection

**3. Data Integrity Pipeline** (`engine.py`)
- File copy → metadata preservation → xxHash64 checksum verification
- Exponential backoff retries (3 attempts: 1s→2s→4s delays)
- Automatic cleanup of corrupted files on verification failure

**4. Dynamic Configuration** (`config.py`)
- Auto-tuning based on hardware: CPU cores → worker count, RAM → buffer size
- Scans Sony camera directories: `DCIM/` and `M4ROOT/CLIP/`
- Supports formats: `.ARW`, `.JPG`, `.JPEG`, `.MP4`, `.MOV`, `.HEIC`, `.HIF`

### Critical Routes & Endpoints
| Route | Purpose | Implementation Notes |
|-------|---------|---------------------|
| `/` | Main UI | Camera-style interface, auto-language detection |
| `/stream` | SSE progress | Real-time backup updates, system stats |
| `/pause`, `/resume`, `/stop` | Control | Modifies `BackupState` flags |
| `/system-stats` | Monitoring | CPU/memory usage via `psutil` |
| `/history` | Path Management | JSON-based source/destination history |

### File Organization Strategy
- **Date-based structure**: Files organized as `YYYY/YYYY-MM-DD/filename`
- **Incremental backups**: Skips existing files based on filename lookup
- **Metadata preservation**: Uses `shutil.copystat()` to maintain timestamps
- **Disk space validation**: Pre-checks available space before starting

## Important Implementation Details

### Language Support
- All UI text defined in `lang.py` with keys like `"scanning"`, `"complete"`, `"copy"`
- Runtime language switching without page reload
- Injected into frontend as JSON during page load

### Testing Infrastructure
- Mock SD card environment in `test_env/` with `DCIM/` structure
- Unit tests for core engine functionality and configuration validation
- Automated CI via GitHub Actions with pytest

### FastHTML Specific Patterns
- Uses `F` for form handling and `Div` for layout components
- MonsterUI integration for CSS-in-JS styling
- Route functions often reuse names (hence ruff ignore for F811)

### Build Configuration
- `pyproject.toml` configured for Python 3.14+ with specific ruff rules
- `sony_backup.spec` bundles static files and hidden imports for PyInstaller
- Excludes development files from builds (logs, test data, caches)

## Development Guidelines

### When Working with Core Logic
- **File scanning logic** is in `BackupEngine.scan_files()` - respects `SOURCE_SUBDIRS` and `SUPPORTED_EXTENSIONS`
- **Copy operations** use thread pool with configurable `CONCURRENT_COPIES`
- **State management** through `BackupState` class - always check pause/stop flags in loops
- **Error handling** uses exponential backoff - don't modify retry logic without understanding performance implications

### When Modifying UI
- **Frontend state** managed in `static/app.js` - language, history, progress tracking
- **SSE connection** automatically reconnects on failure - maintain this resilience
- **Progress visualization** includes donut charts and speed calculations - preserve these for UX
- **Glassmorphism theme** in `static/styles.css` - maintain camera aesthetic

### When Adding Features
- **Configuration** should go in `config.py` with hardware-based defaults
- **New routes** should follow FastHTML patterns with proper error handling
- **Async operations** should use the existing worker pool pattern
- **Language support** requires entries in both EN and CN sections of `lang.py`

## Production Considerations
- Server runs on port 5001 by default (configurable in `config.py`)
- Logs to `backup.log` with INFO level by default
- xxHash64 verification enabled by default for data integrity
- Auto-opens browser on startup (development convenience)
- Supports pause/resume for long-running operations