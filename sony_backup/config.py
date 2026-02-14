"""
📷 Sony Alpha Media Backup - Configuration
All constants and settings
"""

import os
import logging
import multiprocessing

import psutil

logger = logging.getLogger(__name__)

# === Server ===
PORT = 5001
HOST = "0.0.0.0"

# === Paths ===
PACKAGE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(PACKAGE_DIR)
# Kept for backward compatibility (legacy code uses BASE_DIR for project root).
BASE_DIR = PROJECT_ROOT
STATIC_DIR = os.path.join(PROJECT_ROOT, "static")
BG_IMAGE_PATH = os.path.join(PROJECT_ROOT, "assets", "branding", "bg.png")

# === Media Settings ===
SOURCE_SUBDIRS = ["DCIM", "M4ROOT/CLIP"]
SUPPORTED_EXTENSIONS = frozenset([".jpg", ".jpeg", ".arw", ".mp4", ".mov", ".heic", ".hif"])

# === Performance ===
# SSE 消息批量发送间隔（每 N 个文件发送一次进度更新）
BATCH_SIZE = 10
# 最大进度更新次数（避免大量文件时发送过多消息）
MAX_PROGRESS_UPDATES = 50

# === Test Paths ===
TEST_SOURCE = os.path.join(PROJECT_ROOT, "test_env", "mock_sd_card")
TEST_DEST = os.path.join(PROJECT_ROOT, "test_env", "backup_drive")

# === History ===
HISTORY_FILE = os.path.join(PROJECT_ROOT, "path_history.json")
MAX_HISTORY = 5  # 最多保存 5 条历史记录

# === Advanced (Auto-Tuned) ===
ENABLE_CHECKSUM = True  # 是否启用 xxHash 校验
LOG_FILE = os.path.join(PROJECT_ROOT, "backup.log")
LOG_LEVEL = "INFO"


# Dynamic Tuning
def get_optimal_settings():
    # 1. CPU: Dynamic worker scaling
    # - I/O bound work benefits from 2x core count (hyperthreading advantage)
    # - Cap at 32 to prevent queue overhead
    # - RAM constraint ensures 512MB per worker minimum
    cpu_count = multiprocessing.cpu_count()

    # Worker scaling strategy (removed conservative 16 cap)
    max_workers_by_cpu = min(cpu_count * 2, 32)  # Allow up to 2x cores, max 32

    # 2. RAM: Check total physical memory
    total_ram_gb = psutil.virtual_memory().total / (1024**3)

    # RAM constraint: Each worker needs ~512MB for buffers + overhead
    max_workers_by_ram = int(total_ram_gb / 0.5)  # 512MB per worker

    # Use minimum of CPU and RAM constraints
    concurrent = min(max_workers_by_cpu, max_workers_by_ram)
    concurrent = max(concurrent, 2)  # Ensure minimum 2 workers

    # Buffer Size Strategy (Optimized for industry best practices):
    # > 32GB RAM -> 16MB Buffer (was 512MB, 97% reduction)
    # > 16GB RAM -> 12MB Buffer (was 256MB, 95% reduction)
    # > 8GB  RAM -> 8MB Buffer  (was 128MB, 94% reduction)
    # <= 8GB RAM -> 4MB Buffer  (was 64MB, 94% reduction)
    # Smaller buffers improve cache locality and reduce memory pressure
    if total_ram_gb > 32:
        buffer_size = 16 * 1024 * 1024
    elif total_ram_gb > 16:
        buffer_size = 12 * 1024 * 1024
    elif total_ram_gb > 8:
        buffer_size = 8 * 1024 * 1024
    else:
        buffer_size = 4 * 1024 * 1024

    logger.info(f"Auto-tuned: {concurrent} workers, {buffer_size / (1024 * 1024):.0f}MB buffer")

    return concurrent, buffer_size


CONCURRENT_COPIES, COPY_BUFFER_SIZE = get_optimal_settings()
