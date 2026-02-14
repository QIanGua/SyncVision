"""Backward-compatible entry shim for `sony_backup.main`."""

# ruff: noqa: F401,F403
from sony_backup.main import *


if __name__ == "__main__":
    import runpy

    runpy.run_module("sony_backup.main", run_name="__main__")
