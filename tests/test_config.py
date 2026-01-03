import sys
import os
import pytest

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import CONCURRENT_COPIES, COPY_BUFFER_SIZE, get_optimal_settings


def test_dynamic_config_sanity():
    """Verify that dynamic config returns reasonable values"""
    concurrent, buffer = get_optimal_settings()

    # Concurrent copies should be at least 2 and at most 32 (optimized range)
    assert 2 <= concurrent <= 32

    # Buffer size should be one of the optimized steps (industry best practices)
    possible_buffers = [
        4 * 1024 * 1024,   # 4MB  (<=8GB RAM)
        8 * 1024 * 1024,   # 8MB  (>8GB RAM)
        12 * 1024 * 1024,  # 12MB (>16GB RAM)
        16 * 1024 * 1024,  # 16MB (>32GB RAM)
    ]
    assert buffer in possible_buffers


def test_imported_values_match():
    """Verify that the module level variables match the function output"""
    concurrent, buffer = get_optimal_settings()
    assert CONCURRENT_COPIES == concurrent
    assert COPY_BUFFER_SIZE == buffer
