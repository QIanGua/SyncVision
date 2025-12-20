import sys
import os
import pytest

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import CONCURRENT_COPIES, COPY_BUFFER_SIZE, get_optimal_settings

def test_dynamic_config_sanity():
    """Verify that dynamic config returns reasonable values"""
    concurrent, buffer = get_optimal_settings()
    
    # Concurrent copies should be at least 1 and at most 16
    assert 1 <= concurrent <= 16
    
    # Buffer size should be one of the defined steps
    possible_buffers = [
        64 * 1024 * 1024,
        128 * 1024 * 1024,
        256 * 1024 * 1024,
        512 * 1024 * 1024
    ]
    assert buffer in possible_buffers

def test_imported_values_match():
    """Verify that the module level variables match the function output"""
    concurrent, buffer = get_optimal_settings()
    assert CONCURRENT_COPIES == concurrent
    assert COPY_BUFFER_SIZE == buffer
