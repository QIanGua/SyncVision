"""Backward-compatible entry shim for `sony_backup.tray`."""

# ruff: noqa: F401,F403
from sony_backup.tray import *


if __name__ == "__main__":
    import runpy

    runpy.run_module("sony_backup.tray", run_name="__main__")
