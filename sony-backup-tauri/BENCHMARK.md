# Benchmark Procedure

## Goal
Validate backup throughput, UI responsiveness, and telemetry stability for 5k / 15k / 30k files.

## Commands
```bash
# Frontend build + type checks
pnpm build

# Rust backend checks
cargo check --manifest-path src-tauri/Cargo.toml

# Full app package build
pnpm tauri build
```

## Dataset Matrix
- Small: 5,000 mixed media files
- Medium: 15,000 mixed media files
- Large: 30,000 mixed media files

## Test Cases
1. Normal run (no pause)
2. Pause/resume stress (5 toggles)
3. Stop midway (at ~40%)
4. Disk-insufficient failure
5. Source path invalid

## Data Collection Sheet
For each run, capture:
- Duration (s)
- Avg speed (MB/s)
- Telemetry emits (`emitCount`)
- UI stutter observations
- Peak memory
- Error/retry count

## Pass Criteria
- Stable completion for all normal runs
- Pause/resume and stop remain responsive
- Aggregated telemetry cadence remains stable
- No uncontrolled log/memory growth in long run
