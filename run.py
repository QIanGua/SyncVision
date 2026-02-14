#!/usr/bin/env python3
"""
Sony Alpha Backup - Application Entry Point

Usage:
    python run.py          # Start with system tray + auto-open browser
    python run.py --no-tray  # Start web server only (legacy mode)
    python run.py --help     # Show help
"""

import argparse
import sys


def is_packaged():
    """Check if running as a PyInstaller bundle."""
    return getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS")


def main():
    parser = argparse.ArgumentParser(
        description="Sony Alpha Media Backup Tool",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python run.py              Start with system tray and SD card detection
  python run.py --no-tray    Start web server only (opens browser)
  python run.py --port 8080  Use custom port
        """,
    )

    parser.add_argument(
        "--no-tray", action="store_true", help="Run without system tray (web server only)"
    )

    parser.add_argument("--port", type=int, default=None, help="Override default port (5001)")

    parser.add_argument(
        "--no-browser", action="store_true", help="Don't auto-open browser on start"
    )

    args = parser.parse_args()

    # Override port if specified
    if args.port:
        import sony_backup.config as config

        config.PORT = args.port

    # When packaged, always open browser on start for better UX
    auto_open_browser = not args.no_browser

    if args.no_tray:
        run_web_only(auto_open_browser)
    else:
        run_with_tray(auto_open_browser)


def run_web_only(open_browser: bool):
    """Run in web-only mode without system tray."""
    import webbrowser
    import threading
    import uvicorn
    from sony_backup.main import app
    from sony_backup.config import HOST, PORT

    print(f"Starting Sony Backup at http://127.0.0.1:{PORT}")

    if open_browser:

        def delayed_open():
            import time

            time.sleep(1.5)
            webbrowser.open(f"http://127.0.0.1:{PORT}")

        threading.Thread(target=delayed_open, daemon=True).start()

    uvicorn.run(app, host=HOST, port=PORT, log_level="warning")


def run_with_tray(open_browser: bool):
    """Run with system tray and SD card detection."""
    try:
        from sony_backup.tray import TrayApp, TRAY_AVAILABLE

        if not TRAY_AVAILABLE:
            print("System tray not available, falling back to web-only mode...")
            run_web_only(open_browser)
            return

        print("Starting Sony Backup with system tray...")

        # Create tray app
        app = TrayApp()

        # For packaged app or explicit request, open browser immediately
        if open_browser:
            import webbrowser
            import threading
            from sony_backup.config import PORT

            def delayed_open():
                import time

                time.sleep(2)  # Wait for server to start
                webbrowser.open(f"http://127.0.0.1:{PORT}")
                # Also send a notification
                app.notify(
                    title="Sony Backup Started",
                    message="Browser opened. Look for camera icon in menu bar.",
                )

            threading.Thread(target=delayed_open, daemon=True).start()

        # Run tray app (this starts the server too)
        app.run(start_server=True)

    except Exception as e:
        print(f"Error starting tray: {e}")
        print("Falling back to web-only mode...")
        run_web_only(open_browser)


if __name__ == "__main__":
    main()
