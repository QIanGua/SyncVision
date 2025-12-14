"""
📷 Sony Alpha Media Backup - Language Strings
Bilingual support (EN/CN)
"""

LANG = {
    "en": {
        "title": "SONY ALPHA ARCHIVE",
        "subtitle": "Professional Media Offload",
        "source": "Source Media",
        "dest": "Backup Drive",
        "found": "Found",
        "copied": "Copied",
        "skipped": "Skipped",
        "errors": "Errors",
        "log": "Activity Log",
        "reset": "Reset",
        "start": "Start Backup",
        "scanning": "Scanning",
        "indexComplete": "Index complete.",
        "assetsFound": "assets found.",
        "noFiles": "No files to transfer.",
        "initTransfer": "Initializing transfer to:",
        "skip": "Skip:",
        "copy": "Copy:",
        "error": "Error:",
        "complete": "Backup complete. Checksums verified.",
        "successTitle": "Backup Successful",
        "successDesc": "All files verified and transferred securely.",
        "newFiles": "New Files",
        "langSwitch": "中文",
        "processing": "Processing",
        "filesPerSec": "files/sec"
    },
    "cn": {
        "title": "索尼影像归档",
        "subtitle": "专业媒体导入与备份",
        "source": "源存储卡",
        "dest": "备份硬盘",
        "found": "发现",
        "copied": "已复制",
        "skipped": "已跳过",
        "errors": "错误",
        "log": "活动日志",
        "reset": "重置",
        "start": "开始备份",
        "scanning": "正在扫描",
        "indexComplete": "索引完成。",
        "assetsFound": "个媒体文件。",
        "noFiles": "没有发现可传输的文件。",
        "initTransfer": "正在初始化传输到：",
        "skip": "跳过：",
        "copy": "复制：",
        "error": "错误：",
        "complete": "备份完成。已验证校验和。",
        "successTitle": "备份成功",
        "successDesc": "所有文件已安全传输并验证。",
        "newFiles": "新文件",
        "langSwitch": "EN",
        "processing": "处理中",
        "filesPerSec": "文件/秒"
    }
}

def get_text(lang: str, key: str) -> str:
    """Get localized text by key"""
    return LANG.get(lang, LANG['en']).get(key, key)
