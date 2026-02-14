"""Backward-compatible import alias for `sony_backup.engine`."""

import sys

from sony_backup import engine as _engine

sys.modules[__name__] = _engine
