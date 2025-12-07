import os
import datetime
import time

# 配置测试路径
TEST_ROOT = os.path.join(os.getcwd(), "test_env")
SOURCE_DIR = os.path.join(TEST_ROOT, "mock_sd_card")
DEST_DIR = os.path.join(TEST_ROOT, "backup_drive")

def create_dummy_file(path, size_mb=0.1):
    with open(path, "wb") as f:
        f.write(os.urandom(int(size_mb * 1024 * 1024)))

def setup_test_env():
    # 1. 清理旧数据
    if os.path.exists(TEST_ROOT):
        import shutil
        shutil.rmtree(TEST_ROOT)
    
    os.makedirs(SOURCE_DIR)
    os.makedirs(DEST_DIR)
    
    # 2. 模拟 Sony 目录结构
    dcim_dir = os.path.join(SOURCE_DIR, "DCIM", "100MSDCF")
    video_dir = os.path.join(SOURCE_DIR, "M4ROOT", "CLIP")
    
    os.makedirs(dcim_dir)
    os.makedirs(video_dir)
    
    print(f"✅ 创建模拟存储卡目录: {SOURCE_DIR}")
    print(f"✅ 创建模拟备份目录: {DEST_DIR}")
    
    # 3. 创建测试文件
    # 模拟不同日期的照片
    files_to_create = [
        # (文件名, 相对路径, 几天前)
        ("DSC00001.ARW", dcim_dir, 0),    # 今天
        ("DSC00001.JPG", dcim_dir, 0),    # 今天
        ("DSC00002.ARW", dcim_dir, 1),    # 昨天
        ("C0001.MP4", video_dir, 0),      # 今天视频
        ("C0002.MP4", video_dir, 2),      # 前天视频
    ]
    
    current_time = time.time()
    
    for fname, folder, days_ago in files_to_create:
        file_path = os.path.join(folder, fname)
        create_dummy_file(file_path)
        
        # 修改文件时间
        file_time = current_time - (days_ago * 86400)
        os.utime(file_path, (file_time, file_time))
        
        dt_str = datetime.datetime.fromtimestamp(file_time).strftime('%Y-%m-%d')
        print(f"   📄 生成文件: {fname} (日期: {dt_str})")

    print("\n🎉 测试环境就绪！")
    print(f"👉 源目录 (Source): {SOURCE_DIR}")
    print(f"👉 目标目录 (Dest): {DEST_DIR}")

if __name__ == "__main__":
    setup_test_env()
