#!/usr/bin/env python3
"""Run repeatable benchmark matrices and export JSON results."""

from __future__ import annotations

import argparse
import json
import subprocess
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import List


@dataclass
class RunResult:
    run_index: int
    duration_sec: float
    return_code: int


@dataclass
class DatasetResult:
    name: str
    path: str
    file_count: int
    total_bytes: int
    warmup: RunResult
    measured: List[RunResult]


def parse_dataset(value: str) -> tuple[str, Path]:
    if "=" not in value:
        raise argparse.ArgumentTypeError("dataset must be in name=/path format")
    name, raw_path = value.split("=", 1)
    if not name:
        raise argparse.ArgumentTypeError("dataset name cannot be empty")
    path = Path(raw_path).expanduser().resolve()
    if not path.exists() or not path.is_dir():
        raise argparse.ArgumentTypeError(f"dataset path not found: {path}")
    return name, path


def count_files_and_bytes(path: Path) -> tuple[int, int]:
    file_count = 0
    total_bytes = 0
    for item in path.rglob("*"):
        if item.is_file():
            file_count += 1
            total_bytes += item.stat().st_size
    return file_count, total_bytes


def run_once(command: str) -> RunResult:
    started = time.perf_counter()
    completed = subprocess.run(command, shell=True, check=False)
    ended = time.perf_counter()
    return RunResult(
        run_index=0,
        duration_sec=round(ended - started, 3),
        return_code=completed.returncode,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark matrix runner")
    parser.add_argument(
        "--dataset",
        action="append",
        required=True,
        help="name=/absolute/path for a dataset; repeat for multiple sets",
    )
    parser.add_argument(
        "--command",
        required=True,
        help="command to execute per run (example: pnpm -C sony-backup-tauri tauri:build:ci)",
    )
    parser.add_argument("--runs", type=int, default=3, help="measured runs per dataset")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("benchmark-results.json"),
        help="JSON output path",
    )
    args = parser.parse_args()

    datasets = [parse_dataset(item) for item in args.dataset]
    results: List[DatasetResult] = []

    for dataset_name, dataset_path in datasets:
        file_count, total_bytes = count_files_and_bytes(dataset_path)

        warmup = run_once(args.command)
        warmup.run_index = 0

        measured: List[RunResult] = []
        for run_index in range(1, args.runs + 1):
            run = run_once(args.command)
            run.run_index = run_index
            measured.append(run)

        results.append(
            DatasetResult(
                name=dataset_name,
                path=str(dataset_path),
                file_count=file_count,
                total_bytes=total_bytes,
                warmup=warmup,
                measured=measured,
            )
        )

    payload = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "command": args.command,
        "runs": args.runs,
        "datasets": [asdict(item) for item in results],
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"benchmark results written to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
