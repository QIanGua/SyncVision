"""
📷 Sony Alpha Media Backup - Configuration
All constants and settings
"""

import os

# === Server ===
PORT = 5001
HOST = "0.0.0.0"

# === Paths ===
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
BG_IMAGE_PATH = os.path.join(BASE_DIR, "bg.png")

# === Media Settings ===
SOURCE_SUBDIRS = ["DCIM", "M4ROOT/CLIP"]
SUPPORTED_EXTENSIONS = frozenset(['.jpg', '.jpeg', '.arw', '.mp4', '.mov', '.heic', '.hif'])

# === Performance ===
# SSE 消息批量发送间隔（每 N 个文件发送一次进度更新）
BATCH_SIZE = 10
# 最大进度更新次数（避免大量文件时发送过多消息）
MAX_PROGRESS_UPDATES = 50

# === Test Paths ===
TEST_SOURCE = os.path.join(BASE_DIR, "test_env", "mock_sd_card")
TEST_DEST = os.path.join(BASE_DIR, "test_env", "backup_drive")

# === History ===
HISTORY_FILE = os.path.join(BASE_DIR, "path_history.json")
MAX_HISTORY = 5  # 最多保存 5 条历史记录

# === Advanced (Auto-Tuned) ===
ENABLE_CHECKSUM = True         # 是否启用 xxHash 校验
LOG_FILE = "backup.log"       
LOG_LEVEL = "INFO"            

# Dynamic Tuning
import psutil
import multiprocessing

def get_optimal_settings():
    # 1. CPU: Use all physical cores (up to 16)
    cpu_count = multiprocessing.cpu_count()
    concurrent = min(cpu_count, 16)
    
    # 2. RAM: Check total physical memory
    total_ram_gb = psutil.virtual_memory().total / (1024 ** 3)
    
    # Buffer Size Strategy:
    # > 32GB RAM -> 512MB Buffer
    # > 16GB RAM -> 256MB Buffer
    # > 8GB  RAM -> 128MB Buffer
    # <= 8GB RAM -> 64MB Buffer
    if total_ram_gb > 32:
        buffer_size = 512 * 1024 * 1024
    elif total_ram_gb > 16:
        buffer_size = 256 * 1024 * 1024
    elif total_ram_gb > 8:
        buffer_size = 128 * 1024 * 1024
    else:
        buffer_size = 64 * 1024 * 1024
        
    return concurrent, buffer_size

CONCURRENT_COPIES, COPY_BUFFER_SIZE = get_optimal_settings()
