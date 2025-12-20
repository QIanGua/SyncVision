import os
import sys

# Add current dir to path
sys.path.append(os.getcwd())

from engine import backup_engine
from config import TEST_SOURCE

print(f"Testing scan on: {TEST_SOURCE}")
files = backup_engine.scan_files(TEST_SOURCE)
print(f"Found {len(files)} files:")
for f in files:
    print(f"  - {f}")
