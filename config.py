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
