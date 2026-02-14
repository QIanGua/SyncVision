# 项目结构说明

本文档说明 `sony_backup` 仓库的目录职责与维护约定（重构后）。

## 目录总览

```text
sony_backup/
├── sony_backup/               # Python 主应用包（核心业务代码）
│   ├── __init__.py
│   ├── config.py              # 配置与路径/性能参数
│   ├── engine.py              # 备份引擎与并发拷贝逻辑
│   ├── lang.py                # 多语言文案
│   ├── main.py                # Web UI（FastHTML）与 API 路由
│   └── tray.py                # 系统托盘与 SD 卡检测
├── config.py                  # 兼容层（转发到 sony_backup.config）
├── engine.py                  # 兼容层（转发到 sony_backup.engine）
├── lang.py                    # 兼容层（转发到 sony_backup.lang）
├── main.py                    # 兼容层（转发到 sony_backup.main）
├── tray.py                    # 兼容层（转发到 sony_backup.tray）
├── run.py                     # 统一启动入口（推荐）
├── static/                    # Web 静态资源（CSS / JS）
├── assets/                    # 品牌资源（图标/背景）
├── tests/                     # Python 单元测试
├── scripts/                   # 构建与辅助脚本
├── sony-backup-tauri/         # Tauri 客户端子项目（独立构建）
└── docs/                      # 说明与归档文档
```

## 设计原则

1. 单一职责分层  
`sony_backup/` 包只放可运行业务代码；文档、脚本、静态资源各自独立目录。

2. 兼容优先  
保留根目录同名兼容文件，避免旧脚本（如 `from config import ...`）立即失效。

3. 统一入口  
启动与发布统一走 `run.py` 和 `justfile`，减少多入口维护成本。

## 启动与开发

```bash
# Web + 托盘（默认）
uv run python run.py

# 仅 Web
uv run python run.py --no-tray

# 开发调试（兼容旧命令）
uv run python main.py
```

## 后续维护约定

1. 新增 Python 功能模块请优先放入 `sony_backup/` 包内。  
2. 根目录兼容层只做“转发”，不新增业务逻辑。  
3. `docs/archive/` 仅存历史资料，不放当前运行依赖。  
4. 如需进一步拆分，可在 `sony_backup/` 内继续按 `api/`, `services/`, `models/` 细化。
