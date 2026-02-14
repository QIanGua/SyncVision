# Contributing to Sony Alpha Media Backup

感谢您对 Sony Alpha Media Backup 的贡献！本文档提供开发指南和发布流程。

## 开发环境设置

### 前置要求

- Python 3.14+
- [uv](https://github.com/astral-sh/uv) 包管理器
- macOS / Linux（Windows 支持开发中）

### 安装步骤

```bash
# 1. Fork 并 clone 仓库
git clone https://github.com/yourusername/sony-backup
cd sony-backup

# 2. 安装依赖
uv sync --all-groups

# 3. 启动开发服务器
just dev
# 或: uv run python main.py
```

浏览器自动打开 http://127.0.0.1:5001

## 开发工作流

### 代码质量检查

```bash
# 格式化代码
just fmt

# 类型检查
just typecheck

# 代码检查
just lint-fix

# 运行所有检查
just check-all
```

### 测试

```bash
# 运行所有测试
just test

# 带覆盖率报告
just test-cov

# 运行单个测试文件
uv run python -m pytest tests/test_engine.py -v
```

### 构建本地验证

```bash
# 清理之前的构建
just clean

# 构建 .app bundle
just build

# 验证构建产物
ls -lh dist/SonyBackup.app
open dist/SonyBackup.app  # 测试启动
```

## 提交规范

使用 [Conventional Commits](https://www.conventionalcommits.org/) 格式：

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Type:**
- `feat`: 新功能
- `fix`: Bug 修复
- `perf`: 性能优化
- `refactor`: 代码重构
- `docs`: 文档更新
- `test`: 测试相关
- `chore`: 构建/工具链更新

**示例:**
```
feat(engine): add parallel directory scanning

Implement concurrent scanning of DCIM and M4ROOT subdirectories
using ThreadPoolExecutor for 2-3x speed improvement.

Closes #42
```

## Pull Request 流程

1. **创建分支**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **开发和测试**
   - 编写代码
   - 添加测试（保持覆盖率 > 80%）
   - 运行 `just check-all` 确保通过

3. **提交更改**
   ```bash
   git add .
   git commit -m "feat: add your feature"
   ```

4. **推送并创建 PR**
   ```bash
   git push origin feature/your-feature-name
   ```
   - 在 GitHub 创建 Pull Request
   - 填写 PR 模板，描述变更内容
   - 等待 CI 通过和 review

5. **合并**
   - 获得至少 1 个 approve
   - CI 全部通过
   - 维护者合并到 main

## 发布流程（仅维护者）

### 准备发布

1. **更新版本号**
   - 编辑 `CHANGELOG.md`，将 `[Unreleased]` 改为新版本
   - 添加发布日期和变更内容

2. **提交版本更新**
   ```bash
   git add CHANGELOG.md
   git commit -m "chore: prepare v0.2.0 release"
   git push origin main
   ```

### 创建发布 Tag

```bash
# 创建带注释的 tag
git tag -a v0.2.0 -m "Release v0.2.0: Add Homebrew support"

# 推送 tag 触发自动发布
git push origin v0.2.0
```

### 自动化流程

推送 tag 后，GitHub Actions 自动执行：

1. ✅ 提取版本号并更新 `pyproject.toml`
2. ✅ 在 macOS 14 runner 上构建 .app bundle
3. ✅ 创建 DMG 和 ZIP 压缩包
4. ✅ 生成 SHA256 校验和
5. ✅ 创建 GitHub Release 并上传资源
6. ✅ 自动更新 Homebrew formula

### 验证发布

```bash
# 等待 CI 完成（约 5-10 分钟）
# 检查 GitHub Actions 状态

# 测试 Homebrew 安装
brew update
brew upgrade sony-backup

# 验证新版本
sony-backup --version  # 应显示 v0.2.0
```

### 回滚失败的发布

如果发布后发现重大问题：

```bash
# 1. 删除远程 tag
git push origin :refs/tags/v0.2.0

# 2. 删除本地 tag
git tag -d v0.2.0

# 3. 在 GitHub 删除 Release（或使用 gh CLI）
gh release delete v0.2.0 --yes

# 4. 修复问题后重新发布
git commit -m "fix: critical issue in v0.2.0"
git tag -a v0.2.0 -m "Release v0.2.0"
git push origin main v0.2.0
```

## 项目结构

```
sony_backup/
├── main.py              # FastHTML 服务器入口
├── engine.py            # 备份引擎核心逻辑
├── config.py            # 动态配置和硬件调优
├── lang.py              # 多语言支持
├── sony.py              # Sony 相机工具
├── static/
│   ├── app.js           # 前端 UI 逻辑
│   └── styles.css       # 样式表
├── tests/               # 测试套件
├── scripts/             # 辅助脚本
│   └── update_version.py
├── .github/workflows/   # CI/CD 配置
├── sony_backup.spec     # PyInstaller 打包配置
└── pyproject.toml       # 项目元数据
```

## 代码风格

- **Python**: 遵循 PEP 8，使用 `ruff` 格式化
- **JavaScript**: 函数式风格，避免全局变量
- **CSS**: BEM 命名约定，模块化设计
- **注释**: 优先写清晰代码，复杂逻辑添加注释

## 性能优化指南

当前性能基准（v0.1.0 优化后）：
- 吞吐量: 33-41 MB/s
- CPU 利用率: 75-90%
- 内存占用: <2GB

优化建议：
1. 使用 `ThreadPoolExecutor` 并行化 I/O 操作
2. 单次扫描计算校验和（避免重复读取）
3. 优化缓冲区大小（4-16MB 区间）
4. 自适应批处理（动态调整 UI 更新频率）

详见 [性能优化计划](/.claude/plans/iridescent-crafting-puppy.md)

## 安全准则

- ✅ 使用 xxHash64 校验文件完整性
- ✅ 指数退避重试机制（避免 CPU 烧录）
- ✅ 磁盘空间预检查（防止写入中断）
- ✅ 只读源文件操作（永不修改原始数据）
- ❌ 不包含密钥或 credentials 在代码中
- ❌ 不上传包含用户数据的日志

## 获取帮助

- **Bug 报告**: [GitHub Issues](https://github.com/yourusername/sony-backup/issues)
- **功能请求**: [GitHub Discussions](https://github.com/yourusername/sony-backup/discussions)
- **开发文档**: [CLAUDE.md](CLAUDE.md)

---

感谢您的贡献！🎉
