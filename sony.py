import os
import shutil
import datetime
import sys

# --- 1. 请根据你的实际情况修改以下配置 ---

# 相机存储卡根目录: 您的索尼相机存储卡在电脑上的路径。
# 在 Mac 上，它通常是 /Volumes/ 开头的。请将 "UNTITLED" 替换为您存储卡的实际名称。
CARD_ROOT_PATH = "/Volumes/Untitled"

# 目标备份根目录: 您机械硬盘上用于存放备份的根文件夹。
DEST_BASE_DIR = "/Volumes/G-DRIVE ArmorATD/A7RV"

# --- 2. 高级配置 (通常无需修改) ---

# 要扫描的源文件夹列表 (相对于 CARD_ROOT_PATH)
SOURCE_SUBDIRS = ["DCIM", "M4ROOT/CLIP"]

# 要处理的文件类型
SUPPORTED_EXTENSIONS = [
    ".jpg",
    ".jpeg",
    ".arw",
    ".mp4",
    ".mov",
    ".heic",
    ".hif",
    ".xavcs",
]


# --- 3. 脚本主逻辑 (已添加进度条功能) ---


def print_progress(iteration, total, prefix="Progress:", suffix="Complete", length=50, fill="█"):
    """
    在终端中打印一个动态更新的进度条。
    """
    # 避免在总数为零时出现除零错误
    if total == 0:
        percent_str = "100.0"
        filled_length = length
    else:
        percent = 100 * (iteration / float(total))
        percent_str = f"{percent:.1f}"
        filled_length = int(length * iteration // total)

    bar = fill * filled_length + "-" * (length - filled_length)
    # 使用 \r 让光标回到行首，实现单行刷新效果
    sys.stdout.write(f"\r{prefix} |{bar}| {percent_str}% {suffix}")
    sys.stdout.flush()
    if iteration == total:
        sys.stdout.write("\n")  # 任务完成时换行


def safe_transfer_with_progress():
    """
    带进度条地从多个源文件夹安全复制媒体文件。
    """
    print(f"目标目录: {DEST_BASE_DIR}")
    if not os.path.isdir(DEST_BASE_DIR):
        print(f"!! 错误: 目标目录 '{DEST_BASE_DIR}' 不存在。请先创建它。")
        return

    source_dirs = [os.path.join(CARD_ROOT_PATH, sub) for sub in SOURCE_SUBDIRS]

    # --- 步骤 1: 预扫描以获取文件总数 ---
    print("正在预扫描文件，请稍候...")
    total_files_to_process = 0
    files_to_process_list = []
    for source_dir in source_dirs:
        if not os.path.isdir(source_dir):
            print(f"-> 警告: 源文件夹 '{source_dir}' 不存在，已跳过。")
            continue
        for root, _, files in os.walk(source_dir):
            for filename in files:
                if any(filename.lower().endswith(ext) for ext in SUPPORTED_EXTENSIONS):
                    total_files_to_process += 1
                    files_to_process_list.append(os.path.join(root, filename))

    if total_files_to_process == 0:
        print("未找到任何需要处理的文件。任务结束。")
        return

    print(f"扫描完成！总共发现 {total_files_to_process} 个媒体文件。")

    # --- 步骤 2: 执行复制并显示进度条 ---
    processed_count = 0
    total_copied = 0
    total_skipped = 0
    print_progress(0, total_files_to_process)  # 初始化进度条

    for source_path in files_to_process_list:
        filename = os.path.basename(source_path)
        try:
            # 获取拍摄日期并创建目标文件夹结构
            mod_time = os.path.getmtime(source_path)
            creation_date = datetime.datetime.fromtimestamp(mod_time)
            year_folder = creation_date.strftime("%Y")
            date_folder = creation_date.strftime("%Y-%m-%d")
            dest_day_dir = os.path.join(DEST_BASE_DIR, year_folder, date_folder)
            os.makedirs(dest_day_dir, exist_ok=True)

            dest_path = os.path.join(dest_day_dir, filename)

            if os.path.exists(dest_path):
                total_skipped += 1
            else:
                shutil.copy2(source_path, dest_path)
                total_copied += 1

        except Exception as e:
            # 即使有错误，也应该在最终的总结中体现出来，这里暂时只打印
            print(f"\n!! 处理文件 {filename} 时发生错误: {e}")

        # 更新进度
        processed_count += 1
        print_progress(processed_count, total_files_to_process)

    # --- 任务完成，打印最终总结 ---
    print("\n" + "=" * 30)
    print("      所有任务完成！")
    print(f"      成功复制: {total_copied} 个新文件")
    print(f"      跳过重复: {total_skipped} 个文件")
    print(f"      总共处理: {processed_count} 个文件")
    print("=" * 30)
    print("\n重要提示: 请务必检查机械硬盘上的备份，确认无误后再清空相机存储卡。")


if __name__ == "__main__":
    safe_transfer_with_progress()
