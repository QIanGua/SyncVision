# 📷 Sony Alpha Media Backup - 项目管理

# 默认任务：显示帮助
default:
    @just --list

# === 开发 ===

# 启动开发服务器
dev:
    uv run python main.py

# 运行测试
test:
    uv run python -m pytest tests/ -v

# 运行测试并显示覆盖率
test-cov:
    uv run python -m pytest tests/ -v --cov=. --cov-report=term-missing

# === 代码质量 ===

# 格式化代码
fmt:
    uv run ruff format .

# 代码检查
lint:
    uv run ruff check .

# 代码检查并自动修复
lint-fix:
    uv run ruff check . --fix

# 类型检查
typecheck:
    uv run mypy *.py --ignore-missing-imports

# 运行所有检查 (格式化 + lint + 测试)
check-all: fmt lint-fix test
    @echo "✅ All checks passed!"

# === 构建 ===

# 安装依赖
install:
    uv sync

# 构建可执行文件 (PyInstaller)
build:
    uv run pyinstaller sony_backup.spec --noconfirm

# 清理构建产物
clean:
    rm -rf build dist __pycache__ .pytest_cache .mypy_cache *.egg-info
    find . -name "*.pyc" -delete
    find . -name "__pycache__" -type d -delete

# === 实用工具 ===

# 查看日志
log:
    tail -f backup.log

# 清空日志
log-clear:
    echo "" > backup.log

# 重置测试环境
reset-test:
    rm -rf test_env/backup_drive/*

# === 应用启动 ===

# 启动带系统托盘的应用 (推荐)
run:
    uv run python run.py

# 启动仅Web模式 (无托盘)
run-web:
    uv run python run.py --no-tray

# 测试托盘模块
test-tray:
    uv run python -c "from sony_backup.tray import TrayApp; print('Tray module OK')"

# === 发布 ===

# 构建 .app 并创建 DMG
release: build
    ./scripts/create_dmg.sh

# 生成应用图标
icon:
    uv run python scripts/create_icon.py assets/branding/icon.icns
