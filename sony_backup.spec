# -*- mode: python ; coding: utf-8 -*-
"""
PyInstaller spec for Sony Backup - macOS .app bundle
Supports system tray mode with SD card detection
"""

import sys
from pathlib import Path

block_cipher = None

# Get the project root
PROJECT_ROOT = Path(SPECPATH)

a = Analysis(
    ['run.py'],  # New entry point with tray support
    pathex=[str(PROJECT_ROOT)],
    binaries=[],
    datas=[
        ('static', 'static'),
        ('lang.py', '.'),
        ('config.py', '.'),
        ('engine.py', '.'),
        ('main.py', '.'),
        ('tray.py', '.'),
        ('icon.icns', '.'),
    ],
    hiddenimports=[
        # Uvicorn
        'uvicorn',
        'uvicorn.loops.auto',
        'uvicorn.protocols.http.auto',
        'uvicorn.lifespan.on',
        'uvicorn.logging',
        # Starlette
        'starlette',
        'starlette.middleware.cors',
        'starlette.responses',
        'starlette.staticfiles',
        # FastHTML
        'fasthtml',
        'fasthtml.common',
        # MonsterUI
        'monsterui',
        'monsterui.all',
        # System tray
        'pystray',
        'pystray._darwin',  # macOS backend
        'PIL',
        'PIL.Image',
        'PIL.ImageDraw',
        # Notifications
        'plyer',
        'plyer.platforms.macosx.notification',
        # Filesystem monitoring
        'watchdog',
        'watchdog.observers',
        'watchdog.events',
        # PyObjC (macOS)
        'pyobjc',
        'objc',
        'Foundation',
        'AppKit',
        'Cocoa',
        # Other
        'xxhash',
        'psutil',
        'anyio',
        'h11',
        'httptools',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'tkinter',
        'matplotlib',
        'numpy',
        'pandas',
        'scipy',
        'pytest',
        'black',
        'ruff',
    ],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='SonyBackup',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,  # No terminal window
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon='icon.icns',
)

# macOS .app bundle
app = BUNDLE(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    name='Sony Backup.app',
    icon='icon.icns',
    bundle_identifier='com.sonybackup.app',
    version='1.0.0',
    info_plist={
        'NSPrincipalClass': 'NSApplication',
        'NSHighResolutionCapable': True,
        'CFBundleShortVersionString': '1.0.0',
        'CFBundleVersion': '1.0.0',
        'CFBundleDisplayName': 'Sony Backup',
        'CFBundleName': 'Sony Backup',
        'CFBundleExecutable': 'SonyBackup',
        'CFBundlePackageType': 'APPL',
        'CFBundleSignature': '????',
        'LSMinimumSystemVersion': '12.0',
        'NSRequiresAquaSystemAppearance': False,  # Support dark mode
        'LSUIElement': False,  # Show in dock (can be True for menu-bar-only)
        'NSAppleEventsUsageDescription': 'Sony Backup needs to control browsers to open the UI.',
        'NSRemovableVolumesUsageDescription': 'Sony Backup needs access to removable volumes to detect SD cards.',
    },
)
