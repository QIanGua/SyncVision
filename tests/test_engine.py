import os
import sys
import shutil
import tempfile
import pytest

# Add parent directory to path to allow importing engine
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from engine import BackupEngine
from config import ENABLE_CHECKSUM

class TestBackupEngine:
    @pytest.fixture
    def setup_env(self):
        # Create temp dirs
        self.source_dir = tempfile.mkdtemp()
        self.dest_dir = tempfile.mkdtemp()
        self.engine = BackupEngine()
        
        # Create mock structure
        os.makedirs(os.path.join(self.source_dir, "DCIM"))
        
        yield
        
        # Cleanup
        shutil.rmtree(self.source_dir)
        shutil.rmtree(self.dest_dir)

    def test_scan_files(self, setup_env):
        # Create a dummy file
        dummy_file = os.path.join(self.source_dir, "DCIM", "test.jpg")
        with open(dummy_file, "w") as f:
            f.write("test content")
            
        files = self.engine.scan_files(self.source_dir)
        assert len(files) == 1
        assert files[0] == dummy_file

    def test_scan_files_ignore_unsupported(self, setup_env):
        # Create a unsupported file
        dummy_file = os.path.join(self.source_dir, "DCIM", "test.txt")
        with open(dummy_file, "w") as f:
            f.write("test content")
            
        files = self.engine.scan_files(self.source_dir)
        assert len(files) == 0

    def test_copy_file_sync(self, setup_env):
        src_file = os.path.join(self.source_dir, "test_copy.jpg")
        dst_file = os.path.join(self.dest_dir, "test_copy.jpg")
        
        with open(src_file, "wb") as f:
            f.write(b"random data " * 100)
            
        success, size, msg = self.engine.copy_file_sync(src_file, dst_file, "test_copy.jpg")
        
        assert success is True
        assert size == os.path.getsize(src_file)
        assert os.path.exists(dst_file)
        
        if ENABLE_CHECKSUM:
            assert "Verified" in msg or "Success" in msg

    def test_get_existing_files(self, setup_env):
        # Create a file in dest
        dst_file = os.path.join(self.dest_dir, "existing.jpg")
        with open(dst_file, "w") as f:
            f.write("exists")
            
        existing = self.engine.get_existing_files(self.dest_dir)
        assert "existing.jpg" in existing
