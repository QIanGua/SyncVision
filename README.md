# 📷 Sony Alpha 相机媒体安全备份工具

一个基于 Web 的相机媒体备份工具，专为索尼 Alpha 系列相机用户设计。提供现代化界面、实时进度反馈和智能增量备份功能。

![Python](https://img.shields.io/badge/python-3.11+-blue.svg)
![FastHTML](https://img.shields.io/badge/FastHTML-0.6+-green.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

## ✨ 功能特点

| 功能 | 说明 |
|------|------|
| 🔒 **安全优先** | 使用 `shutil.copy2` 复制，保留文件元数据，绝不修改源文件 |
| 📂 **智能分类** | 按拍摄日期 (`YYYY/YYYY-MM-DD`) 自动组织文件目录 |
| ⏭️ **增量备份** | 预扫描目标目录，自动跳过已存在的文件 |
| ⚡ **高性能** | 异步文件复制 + 批量 SSE 消息，处理大量文件更快 |
| 📊 **实时反馈** | Server-Sent Events 实时推送进度和日志 |
| 📝 **历史记录** | 自动保存常用路径，下次使用时可快速选择 |
| � **双语支持** | 中文 / English 一键切换 |
| �🎨 **现代界面** | 相机风格设计，支持深色模式 |

## 🚀 快速开始

### 环境要求

- Python 3.11+
- [uv](https://github.com/astral-sh/uv) 包管理器

### 安装与运行

```bash
# 克隆项目
git clone <repo-url>
cd sony_backup

# 安装依赖 (首次)
uv sync

# 启动应用
uv run python main.py

# 打开浏览器访问
open http://127.0.0.1:5001
```

## 📸 支持的文件格式

| 类型 | 格式 | 说明 |
|------|------|------|
| RAW | `.ARW` | Sony Alpha 原始格式 |
| 照片 | `.JPG`, `.JPEG`, `.HEIC`, `.HIF` | 标准照片格式 |
| 视频 | `.MP4`, `.MOV` | 视频文件 |

## 🔧 配置说明

### 目录结构

```
sony_backup/
├── main.py           # 主应用入口
├── config.py         # 配置常量
├── lang.py           # 多语言文本
├── static/
│   ├── styles.css    # 样式文件
│   └── app.js        # 前端逻辑
├── test_env/         # 测试环境
│   ├── mock_sd_card/ # 模拟 SD 卡
│   └── backup_drive/ # 模拟备份盘
└── path_history.json # 历史路径记录 (自动生成)
```

### 配置文件 (`config.py`)

```python
# 服务器端口
PORT = 5001

# 媒体目录扫描路径
SOURCE_SUBDIRS = ["DCIM", "M4ROOT/CLIP"]

# 支持的文件扩展名
SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.arw', '.mp4', '.mov', '.heic', '.hif']

# 性能优化
BATCH_SIZE = 10           # 批量消息间隔
MAX_PROGRESS_UPDATES = 50 # 最大进度更新次数
MAX_HISTORY = 5           # 历史记录条数
```

## 🛡️ 安全机制

1. **只读源文件** - 备份过程中绝不修改或删除源文件
2. **增量备份** - 目标已存在的文件自动跳过，不会覆盖
3. **元数据保留** - 使用 `shutil.copy2` 保留原始创建/修改时间
4. **错误隔离** - 单个文件失败不影响其他文件的备份
5. **预扫描验证** - 开始前扫描源目录，显示文件总数确认

## 🏗️ 技术架构

```
┌─────────────────────────────────────────────────────────┐
│                      Frontend                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │
│  │  styles.css │  │   app.js    │  │  EventSource   │  │
│  │   (UI样式)   │  │  (前端逻辑)  │  │   (SSE接收)    │  │
│  └─────────────┘  └─────────────┘  └─────────────────┘  │
└─────────────────────────────────────────────────────────┘
                           │
                    HTTP / SSE
                           │
┌─────────────────────────────────────────────────────────┐
│                      Backend (main.py)                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │
│  │  FastHTML   │  │  路由处理    │  │ ThreadPool     │  │
│  │   (框架)    │  │  (/, /stream)│  │  (异步复制)    │  │
│  └─────────────┘  └─────────────┘  └─────────────────┘  │
│                                                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │
│  │ config.py   │  │  lang.py    │  │ path_history   │  │
│  │   (配置)    │  │   (多语言)   │  │   (历史记录)   │  │
│  └─────────────┘  └─────────────┘  └─────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

## 🧪 开发与测试

### 生成测试数据

```bash
# 生成模拟 SD 卡数据
uv run python create_test_data.py
```

### 手动终止服务

```bash
# 方式 1: 查找并终止占用端口的进程
lsof -t -i:5001 | xargs kill -9

# 方式 2: 按名称终止
pkill -f "uv run"
```

## 📄 许可证

MIT License

## 🙏 致谢

- [FastHTML](https://fastht.ml) - 优雅的 Python Web 框架
- [MonsterUI](https://monsterui.answer.ai) - 精美的 UI 组件库
- [uv](https://github.com/astral-sh/uv) - 极速 Python 包管理器
