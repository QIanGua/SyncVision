"""
System Tray Integration for Sony Alpha Backup
Provides:
- Menu bar icon with quick actions
- SD card auto-detection
- Desktop notifications
"""

import os
import sys
import threading
import time
import webbrowser
from pathlib import Path
from typing import Callable, Optional

# Platform detection
IS_MACOS = sys.platform == "darwin"
IS_WINDOWS = sys.platform == "win32"

# Conditional imports
try:
    import pystray
    from PIL import Image, ImageDraw

    TRAY_AVAILABLE = True
except ImportError:
    TRAY_AVAILABLE = False

try:
    from plyer import notification

    NOTIFICATION_AVAILABLE = True
except ImportError:
    NOTIFICATION_AVAILABLE = False

from .config import PORT, SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS


class SDCardDetector:
    """
    Cross-platform SD card detection.
    Monitors /Volumes (macOS) or drive letters (Windows) for Sony camera media.
    """

    def __init__(self, on_card_detected: Callable[[str], None]):
        self.on_card_detected = on_card_detected
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._known_volumes: set = set()

        # Platform-specific volume roots
        if IS_MACOS:
            self._volume_root = Path("/Volumes")
        elif IS_WINDOWS:
            self._volume_root = None  # Will scan drive letters
        else:
            self._volume_root = Path("/media") / os.getenv("USER", "")

    def _get_current_volumes(self) -> set:
        """Get currently mounted volumes."""
        volumes = set()

        if IS_WINDOWS:
            # Scan drive letters D: through Z:
            import string

            for letter in string.ascii_uppercase[3:]:  # Skip A, B, C
                drive = f"{letter}:\\"
                if os.path.exists(drive):
                    volumes.add(drive)
        else:
            # macOS / Linux
            if self._volume_root and self._volume_root.exists():
                for vol in self._volume_root.iterdir():
                    if vol.is_dir() and not vol.name.startswith("."):
                        volumes.add(str(vol))

        return volumes

    def _is_sony_card(self, volume_path: str) -> bool:
        """Check if volume contains Sony camera media structure."""
        vol = Path(volume_path)

        for subdir in SOURCE_SUBDIRS:
            subdir_path = vol / subdir
            if subdir_path.exists() and subdir_path.is_dir():
                # Check for actual media files
                for ext in SUPPORTED_EXTENSIONS:
                    if list(subdir_path.rglob(f"*{ext}")) or list(
                        subdir_path.rglob(f"*{ext.upper()}")
                    ):
                        return True
        return False

    def _monitor_loop(self):
        """Main monitoring loop."""
        self._known_volumes = self._get_current_volumes()

        while self._running:
            time.sleep(2)  # Poll every 2 seconds

            current = self._get_current_volumes()
            new_volumes = current - self._known_volumes

            for vol in new_volumes:
                # Small delay to let the volume fully mount
                time.sleep(1)
                if self._is_sony_card(vol):
                    self.on_card_detected(vol)

            self._known_volumes = current

    def start(self):
        """Start monitoring for SD card insertion."""
        if self._running:
            return

        self._running = True
        self._thread = threading.Thread(target=self._monitor_loop, daemon=True)
        self._thread.start()

    def stop(self):
        """Stop monitoring."""
        self._running = False
        if self._thread:
            self._thread.join(timeout=3)


class TrayApp:
    """
    System tray application wrapper.
    Manages tray icon, menu, and integrates SD card detection.
    """

    def __init__(self, server_url: str = f"http://127.0.0.1:{PORT}"):
        self.server_url = server_url
        self._icon: Optional[pystray.Icon] = None
        self._sd_detector: Optional[SDCardDetector] = None
        self._detected_card: Optional[str] = None

    def _create_icon_image(self, color: str = "#FF6B35") -> Image.Image:
        """Create a simple camera icon for the tray."""
        size = 64
        image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(image)

        # Camera body
        draw.rounded_rectangle([8, 16, 56, 48], radius=4, fill=color)

        # Lens
        draw.ellipse([24, 22, 44, 42], fill="#FFFFFF")
        draw.ellipse([28, 26, 40, 38], fill=color)

        # Flash bump
        draw.rectangle([12, 12, 28, 18], fill=color)

        return image

    def _on_card_detected(self, volume_path: str):
        """Callback when Sony SD card is detected."""
        self._detected_card = volume_path
        volume_name = os.path.basename(volume_path)

        # Send desktop notification
        self.notify(
            title="Sony SD Card Detected",
            message=f"Found camera media on '{volume_name}'. Click to start backup.",
        )

        # Update tray menu
        self._update_menu()

    def notify(self, title: str, message: str):
        """Send desktop notification."""
        if NOTIFICATION_AVAILABLE:
            try:
                notification.notify(
                    title=title,
                    message=message,
                    app_name="Sony Backup",
                    timeout=10,
                )
            except Exception:
                pass  # Notification failed, ignore

    def _open_ui(self):
        """Open the web UI in browser."""
        webbrowser.open(self.server_url)

    def _start_backup_detected(self):
        """Start backup with detected card."""
        if self._detected_card:
            # Open UI with pre-filled source
            url = f"{self.server_url}?source={self._detected_card}"
            webbrowser.open(url)

    def _quit(self):
        """Quit the tray application."""
        if self._sd_detector:
            self._sd_detector.stop()
        if self._icon:
            self._icon.stop()

    def _build_menu(self) -> pystray.Menu:
        """Build the tray menu."""
        items = [
            pystray.MenuItem("Open Sony Backup", self._open_ui, default=True),
        ]

        # Add detected card option if available
        if self._detected_card:
            card_name = os.path.basename(self._detected_card)
            items.append(
                pystray.MenuItem(f"Backup from '{card_name}'", self._start_backup_detected)
            )

        items.extend(
            [
                pystray.Menu.SEPARATOR,
                pystray.MenuItem(
                    "SD Card Detection",
                    pystray.Menu(
                        pystray.MenuItem(
                            "Enabled",
                            lambda: None,
                            checked=lambda _: self._sd_detector and self._sd_detector._running,
                        ),
                    ),
                ),
                pystray.Menu.SEPARATOR,
                pystray.MenuItem("Quit", self._quit),
            ]
        )

        return pystray.Menu(*items)

    def _update_menu(self):
        """Update the tray menu (e.g., after card detection)."""
        if self._icon:
            self._icon.menu = self._build_menu()
            self._icon.update_menu()

    def run(self, start_server: bool = True):
        """
        Run the tray application.

        Args:
            start_server: If True, also start the web server in background.
        """
        if not TRAY_AVAILABLE:
            print("Tray not available. Running server only.")
            return False

        # Start SD card detector
        self._sd_detector = SDCardDetector(self._on_card_detected)
        self._sd_detector.start()

        # Create tray icon
        self._icon = pystray.Icon(
            name="SonyBackup",
            icon=self._create_icon_image(),
            title="Sony Backup",
            menu=self._build_menu(),
        )

        # Start server in background if requested
        if start_server:
            server_thread = threading.Thread(target=self._run_server, daemon=True)
            server_thread.start()

            # Give server time to start
            time.sleep(1)
            self.notify(
                title="Sony Backup Ready",
                message="System tray icon active. Insert SD card to start backup.",
            )

        # Run tray (blocks)
        self._icon.run()
        return True

    def _run_server(self):
        """Run the web server."""
        import uvicorn
        from .main import app
        from .config import HOST, PORT

        uvicorn.run(app, host=HOST, port=PORT, log_level="warning")


def run_tray_app():
    """Entry point for tray application."""
    app = TrayApp()
    if not app.run(start_server=True):
        # Fallback to server-only mode
        from .main import app as web_app
        import uvicorn
        from .config import HOST, PORT

        print(f"Starting server at http://127.0.0.1:{PORT}")
        webbrowser.open(f"http://127.0.0.1:{PORT}")
        uvicorn.run(web_app, host=HOST, port=PORT)


if __name__ == "__main__":
    run_tray_app()
