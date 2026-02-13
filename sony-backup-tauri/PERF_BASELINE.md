# SyncVision Performance Baseline

## Scope
This baseline records the post-refactor telemetry and validation procedure for the Tauri desktop client.

## Environment Template
- OS: macOS (primary)
- CPU: [fill machine model]
- RAM: [fill memory]
- Disk type: [fill SSD/HDD]
- Build: `pnpm build` + `cargo check`

## Metrics to Capture
1. End-to-end backup duration (5k / 15k / 30k files)
2. Mean transfer speed (MB/s)
3. Frontend telemetry event rate (target 8-12Hz)
4. Main thread long tasks (>50ms)
5. Peak frontend memory usage
6. Error count and stop/pause latency

## Telemetry Fields
The app emits aggregated `backup-telemetry` payloads:
- `progress.percent/current/total/speed`
- `stats.found/copied/skipped/errors`
- `scanMs`, `copyMs`, `emitCount`
- batched `logs[]` with fixed timestamps

## Baseline Runbook
1. Prepare fixed fixture set in three sizes: 5k, 15k, 30k.
2. Run one warm-up and three measured runs per size.
3. Record:
   - total duration
   - median speed
   - telemetry event count
   - failures or retries
4. Compare against previous release branch.

## Acceptance Targets
- Throughput improvement: 20-35% versus previous build on same machine
- UI remains responsive under sustained transfer
- Event stream remains aggregated (no per-file dual-event flood)

## Notes
- Current runtime profile is available via `get_runtime_profile`.
- For apples-to-apples comparison, disable background sync tools during benchmark.
