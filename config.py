"""Backward-compatible import alias for `sony_backup.config`."""

import sys

from sony_backup import config as _config

sys.modules[__name__] = _config
