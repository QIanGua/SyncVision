# 🚀 分发系统设置指南

本文档提供完成 Sony Alpha 备份工具分发设置的后续步骤。

## ✅ 已完成的工作

自动化分发基础设施已就绪：

1. **版本管理脚本** - `scripts/update_version.py`
2. **PyInstaller 配置** - `sony_backup.spec` (生成 .app bundle)
3. **GitHub Actions Workflows**:
   - `.github/workflows/release.yml` - 自动构建和发布
   - `.github/workflows/update-formula.yml` - 自动更新 Homebrew formula
4. **文档更新**:
   - `README.md` - 添加安装说明
   - `CHANGELOG.md` - 版本历史记录
   - `CONTRIBUTING.md` - 开发和发布指南
5. **构建配置** - `.gitignore` 已更新

## 📋 下一步操作清单

### 1. 创建 GitHub 远程仓库

```bash
# 在 GitHub 创建新仓库: sony-backup
# 然后执行：
cd /Users/qianlong/Dotfiles/custom_scripts/sony_backup
git remote add origin https://github.com/YOURUSERNAME/sony-backup.git
git push -u origin main
```

⚠️ **重要**: 将 `YOURUSERNAME` 替换为您的 GitHub 用户名

### 2. 更新 GitHub 仓库引用

需要在以下文件中替换 `yourusername` 为您的实际 GitHub 用户名：

- `README.md` (多处)
- `.github/workflows/release.yml` (第 89 行)
- `.github/workflows/update-formula.yml` (第 30 行)
- `CONTRIBUTING.md` (多处)

快速替换命令：
```bash
# macOS/Linux
find . -type f \( -name "*.md" -o -name "*.yml" \) -exec sed -i '' 's/yourusername/YOUR_GITHUB_USERNAME/g' {} +

# 或手动编辑每个文件
```

### 3. 生成应用图标 (icon.icns)

当前 `sony_backup.spec` 引用了 `icon.icns`，但该文件尚未创建。

**选项 A: 从 bg.png 转换（如果存在）**

```bash
# 1. 创建 iconset 目录
mkdir SonyBackup.iconset

# 2. 使用 sips 生成不同尺寸
sips -z 16 16     bg.png --out SonyBackup.iconset/icon_16x16.png
sips -z 32 32     bg.png --out SonyBackup.iconset/icon_16x16@2x.png
sips -z 32 32     bg.png --out SonyBackup.iconset/icon_32x32.png
sips -z 64 64     bg.png --out SonyBackup.iconset/icon_32x32@2x.png
sips -z 128 128   bg.png --out SonyBackup.iconset/icon_128x128.png
sips -z 256 256   bg.png --out SonyBackup.iconset/icon_128x128@2x.png
sips -z 256 256   bg.png --out SonyBackup.iconset/icon_256x256.png
sips -z 512 512   bg.png --out SonyBackup.iconset/icon_256x256@2x.png
sips -z 512 512   bg.png --out SonyBackup.iconset/icon_512x512.png
sips -z 1024 1024 bg.png --out SonyBackup.iconset/icon_512x512@2x.png

# 3. 转换为 icns
iconutil -c icns SonyBackup.iconset

# 4. 清理临时文件
rm -rf SonyBackup.iconset
```

**选项 B: 临时使用系统默认图标**

如果暂时不需要自定义图标，可以在 `sony_backup.spec` 中注释掉 `icon='icon.icns'` 行：

```python
# icon='icon.icns',  # TODO: Add custom icon later
```

### 4. 创建 Homebrew Tap 仓库

```bash
# 1. 在 GitHub 创建新仓库: homebrew-tap

# 2. 在本地创建并推送
cd ~
mkdir homebrew-tap
cd homebrew-tap
mkdir Formula

# 3. 创建 Formula 文件
cat > Formula/sony-backup.rb << 'EOF'
class SonyBackup < Formula
  desc "Production-grade Sony Alpha camera media backup with real-time monitoring"
  homepage "https://github.com/YOURUSERNAME/sony-backup"
  url "https://github.com/YOURUSERNAME/sony-backup/releases/download/v0.2.0/SonyBackup-0.2.0-macOS.zip"
  sha256 "PLACEHOLDER_CHECKSUM"  # Will be auto-updated by CI
  version "0.2.0"
  license "MIT"

  depends_on macos: :monterey

  def install
    prefix.install "SonyBackup.app"
    bin.install_symlink "#{prefix}/SonyBackup.app/Contents/MacOS/sony_backup" => "sony-backup"
  end

  def caveats
    <<~EOS
      启动服务器：
        sony-backup

      或打开应用：
        open -a SonyBackup

      访问：http://127.0.0.1:5001
    EOS
  end

  test do
    assert_predicate bin/"sony-backup", :exist?
  end
end
EOF

# 4. 初始化 git 并推送
git init
git add .
git commit -m "feat: add sony-backup formula"
git remote add origin https://github.com/YOURUSERNAME/homebrew-tap.git
git push -u origin main
```

### 5. 设置 GitHub Secrets

在您的 **sony-backup** 仓库设置中添加 Secret：

1. 访问 `https://github.com/YOURUSERNAME/sony-backup/settings/secrets/actions`
2. 点击 "New repository secret"
3. 名称: `HOMEBREW_TAP_TOKEN`
4. 值: [创建 Personal Access Token](https://github.com/settings/tokens/new)
   - Scopes: 选择 `repo` (完整仓库访问权限)
   - 描述: "Update Homebrew formula for sony-backup"
   - 过期时间: 建议 90 天或无过期

### 6. 本地测试构建

```bash
cd /Users/qianlong/Dotfiles/custom_scripts/sony_backup

# 清理之前的构建
just clean

# 构建 .app bundle
just build

# 验证
ls -lh dist/SonyBackup.app/
open dist/SonyBackup.app  # 应该能正常启动
```

如果构建失败并提示找不到 `icon.icns`，请完成步骤 3。

### 7. 创建第一个发布（Beta 测试）

```bash
# 1. 确保所有更改已提交
git add .
git commit -m "chore: setup distribution infrastructure"
git push origin main

# 2. 创建 beta tag 测试完整流程
git tag -a v0.2.0-beta -m "Release v0.2.0-beta: Test automated distribution"
git push origin v0.2.0-beta

# 3. 监控 GitHub Actions
# 访问: https://github.com/YOURUSERNAME/sony-backup/actions
# 等待构建完成（约 5-10 分钟）

# 4. 验证 Release 创建成功
# 访问: https://github.com/YOURUSERNAME/sony-backup/releases

# 5. 测试 Homebrew 安装
brew tap YOURUSERNAME/tap
brew install sony-backup
sony-backup  # 应该启动服务器
```

### 8. 创建正式发布

Beta 测试成功后：

```bash
# 1. 更新 CHANGELOG.md
# 将 [Unreleased] 改为 [0.2.0] 并添加发布日期

# 2. 提交更改
git add CHANGELOG.md
git commit -m "chore: prepare v0.2.0 release"
git push origin main

# 3. 创建正式 tag
git tag -a v0.2.0 -m "Release v0.2.0: Add automated distribution"
git push origin v0.2.0

# 4. 等待 CI 完成并验证
```

## 📚 参考文档

- **开发指南**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **变更日志**: [CHANGELOG.md](CHANGELOG.md)
- **完整计划**: [/.claude/plans/iridescent-crafting-puppy.md](/.claude/plans/iridescent-crafting-puppy.md)

## 🆘 故障排查

### Q: PyInstaller 构建失败提示找不到 icon.icns
**A**: 完成步骤 3 生成图标文件，或临时注释掉 spec 文件中的 icon 配置

### Q: GitHub Actions 失败提示 "No such file or directory: icon.icns"
**A**: 确保 `icon.icns` 已提交到仓库根目录

### Q: Homebrew formula 更新失败
**A**: 检查 `HOMEBREW_TAP_TOKEN` secret 是否正确设置且有效

### Q: 本地构建的 .app 无法启动
**A**: 检查控制台输出，确保所有 Python 依赖已安装（`uv sync --all-groups`）

## 🎯 预期结果

完成以上步骤后，您将拥有：

- ✅ 自动化的 GitHub Releases（推送 tag 即发布）
- ✅ 可通过 Homebrew 安装的 macOS 应用
- ✅ 专业的 .app bundle 和 DMG 安装包
- ✅ 完整的开发和发布文档
- ✅ 每月仅需 2 小时的维护成本

---

**预计完成时间**: 30-60 分钟（首次设置）

如有问题，请查阅 [CONTRIBUTING.md](CONTRIBUTING.md) 或提交 Issue。
