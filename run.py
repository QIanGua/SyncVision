#!/usr/bin/env python3
"""
Sony Alpha Backup - Application Entry Point

Usage:
    python run.py          # Start with system tray (recommended)
    python run.py --no-tray  # Start web server only (legacy mode)
    python run.py --help     # Show help
"""

import argparse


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
        import config

        config.PORT = args.port

    if args.no_tray:
        # Legacy mode: just run the web server
        print("Starting in web-only mode...")
        import webbrowser
        import threading
        import uvicorn
        from main import app
        from config import HOST, PORT

        if not args.no_browser:

            def open_browser():
                import time

                time.sleep(1)
                webbrowser.open(f"http://127.0.0.1:{PORT}")

            threading.Thread(target=open_browser, daemon=True).start()

        print(f"Server running at http://127.0.0.1:{PORT}")
        uvicorn.run(app, host=HOST, port=PORT)
    else:
        # Tray mode with SD card detection
        print("Starting with system tray...")
        try:
            from tray import run_tray_app

            run_tray_app()
        except ImportError as e:
            print(f"Tray dependencies not available: {e}")
            print("Falling back to web-only mode...")
            # Fallback
            import webbrowser
            import uvicorn
            from main import app
            from config import HOST, PORT

            if not args.no_browser:
                import threading

                def open_browser():
                    import time

                    time.sleep(1)
                    webbrowser.open(f"http://127.0.0.1:{PORT}")

                threading.Thread(target=open_browser, daemon=True).start()

            uvicorn.run(app, host=HOST, port=PORT)


if __name__ == "__main__":
    main()
