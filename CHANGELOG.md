# Changelog

All notable changes to Sony Alpha Media Backup will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- macOS .app bundle distribution
- Homebrew formula for easy installation
- Automated GitHub releases via CI/CD
- DMG installer packaging

## [0.1.0] - 2025-12-XX

### Added
- Initial release
- Web-based backup interface with camera-style UI
- xxHash64 file integrity verification
- Real-time progress monitoring with SSE
- CPU and memory usage monitoring
- Bilingual support (English/Chinese)
- Automatic date-based file organization (YYYY/YYYY-MM-DD)
- Incremental backup with file skip detection
- Parallel file processing with worker pool
- Exponential backoff retry mechanism
- Disk space pre-check before backup

### Supported Formats
- RAW: `.ARW` (Sony Alpha RAW)
- Photos: `.JPG`, `.JPEG`, `.HEIC`, `.HIF`
- Videos: `.MP4`, `.MOV`

### Supported Cameras
- Sony Alpha series with DCIM structure
- Sony camcorders with M4ROOT/CLIP structure
