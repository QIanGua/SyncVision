#!/usr/bin/env python3
"""
Version updater for CI builds.
Extracts version from git tag and updates pyproject.toml
"""

import os
import re
import sys


def extract_version_from_tag(github_ref: str) -> str:
    """Extract version from GitHub ref (e.g., refs/tags/v0.2.0 -> 0.2.0)"""
    match = re.match(r"refs/tags/v(.+)", github_ref)
    if not match:
        print(f"Error: Invalid GITHUB_REF format: {github_ref}", file=sys.stderr)
        sys.exit(1)
    return match.group(1)


def update_pyproject_version(file_path: str, new_version: str):
    """Update version in pyproject.toml"""
    with open(file_path, "r") as f:
        content = f.read()

    # Replace version line
    updated = re.sub(
        r'version\s*=\s*"[^"]+"',
        f'version = "{new_version}"',
        content,
    )

    if updated == content:
        print(f"Warning: No version line found in {file_path}", file=sys.stderr)
        sys.exit(1)

    with open(file_path, "w") as f:
        f.write(updated)

    print(f"✅ Updated pyproject.toml version to {new_version}")


if __name__ == "__main__":
    # Get version from environment or command line
    github_ref = os.environ.get("GITHUB_REF")
    if not github_ref and len(sys.argv) > 1:
        github_ref = sys.argv[1]

    if not github_ref:
        print("Error: GITHUB_REF not set and no argument provided", file=sys.stderr)
        print("Usage: python update_version.py <refs/tags/vX.Y.Z>", file=sys.stderr)
        sys.exit(1)

    version = extract_version_from_tag(github_ref)
    pyproject_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pyproject.toml"
    )

    update_pyproject_version(pyproject_path, version)
