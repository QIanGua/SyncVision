"""Backward-compatible import alias for `sony_backup.lang`."""

import sys

from sony_backup import lang as _lang

sys.modules[__name__] = _lang
