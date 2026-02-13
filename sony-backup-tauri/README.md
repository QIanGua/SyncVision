# SyncVision (Tauri)

SyncVision is a desktop backup client for Sony media offload workflows.

## Stack

- Frontend: React + TypeScript + Vite + Zustand
- Backend: Tauri v2 + Rust + Tokio worker pipeline
- Integrity: xxHash64 verification (`read_back_hash` by default)

## Development

```bash
# frontend typecheck + bundle
pnpm -C sony-backup-tauri build

# Rust compile checks
cargo check --manifest-path sony-backup-tauri/src-tauri/Cargo.toml

# Run desktop app in dev mode
pnpm -C sony-backup-tauri tauri dev
```

## Build Modes

```bash
# Local build: .app only (faster, no DMG)
pnpm -C sony-backup-tauri tauri:build:app

# CI build: .app only
pnpm -C sony-backup-tauri tauri:build:ci

# Release build: .app + .dmg
pnpm -C sony-backup-tauri tauri:build:release
```

- GitHub release workflow: tag `tauri-v*.*.*` triggers `.app + .dmg` build.

## sccache

- Local builds automatically use `sccache` when installed via:
  - `/Users/qianlong/Code/sony_backup/sony-backup-tauri/scripts/with_sccache.sh`
- CI and release workflows install `sccache`, cache `~/.cache/sccache`, and run builds through the same wrapper script.

## Key Runtime Defaults

- `conflictPolicy`: `rename_with_counter`
- `skipPolicy`: `size_mtime`
- `verifyMode`: `read_back_hash`
- Telemetry interval: `100ms`

## CI Gates

The Tauri workflow validates:

- `pnpm typecheck`
- `pnpm build`
- `cargo check`
- `cargo clippy -D warnings`
- `cargo test`

See `/Users/qianlong/Code/sony_backup/.github/workflows/tauri-ci.yml`.

## Benchmark Docs

- `/Users/qianlong/Code/sony_backup/sony-backup-tauri/PERF_BASELINE.md`
- `/Users/qianlong/Code/sony_backup/sony-backup-tauri/BENCHMARK.md`

## Benchmark Automation

```bash
python3 sony-backup-tauri/scripts/benchmark_matrix.py \
  --dataset small=/path/to/5k \
  --dataset medium=/path/to/15k \
  --dataset large=/path/to/30k \
  --command "pnpm -C sony-backup-tauri build" \
  --runs 3 \
  --output sony-backup-tauri/benchmark/results.json
```
