# -*- mode: python ; coding: utf-8 -*-

block_cipher = None

a = Analysis(
    ['main.py'],
    pathex=[],
    binaries=[],
    datas=[
        ('static', 'static'),
        ('lang.py', '.'),
        ('config.py', '.'),
    ],
    hiddenimports=[
        'uvicorn.loops.auto',
        'uvicorn.protocols.http.auto',
        'uvicorn.lifespan.on',
        'starlette.middleware.cors',
        'fasthtml',
        'monsterui',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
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
    name='sony_backup',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,  # Changed: Hide terminal window for .app bundle
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon='icon.icns',  # Added: macOS app icon (create from bg.png)
)

# Create macOS .app bundle instead of COLLECT folder
app = BUNDLE(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    name='SonyBackup.app',
    icon='icon.icns',
    bundle_identifier='com.sonybackup.app',
    version='0.1.0',  # Will be updated by CI during build
    info_plist={
        'NSPrincipalClass': 'NSApplication',
        'NSHighResolutionCapable': 'True',
        'CFBundleShortVersionString': '0.1.0',
        'CFBundleDisplayName': 'Sony Backup',
        'CFBundleName': 'SonyBackup',
        'LSMinimumSystemVersion': '12.0',  # macOS Monterey+ (Python 3.14 requirement)
        'NSRequiresAquaSystemAppearance': 'False',
    },
)
