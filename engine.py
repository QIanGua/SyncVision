import os
import shutil
import datetime
import asyncio
import time
import logging
import xxhash
from concurrent.futures import ThreadPoolExecutor
from typing import List, Tuple, Set, Dict, Generator

from config import (
    SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS, 
    CONCURRENT_COPIES, COPY_BUFFER_SIZE, 
    ENABLE_CHECKSUM, LOG_FILE, LOG_LEVEL
)
from lang import LANG

# Configure Logger
logging.basicConfig(
    filename=LOG_FILE,
    level=getattr(logging, LOG_LEVEL),
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class BackupState:
    def __init__(self):
        self.is_paused = False
        self.is_stopped = False
        self.is_running = False
    
    def reset(self):
        self.is_paused = False
        self.is_stopped = False
        self.is_running = False
    
    def start(self):
        self.is_paused = False
        self.is_stopped = False
        self.is_running = True
    
    def pause(self):
        self.is_paused = True
        logger.info("Backup paused by user")
    
    def resume(self):
        self.is_paused = False
        logger.info("Backup resumed by user")
    
    def stop(self):
        self.is_stopped = True
        self.is_running = False
        logger.warning("Backup stopped by user")

class BackupEngine:
    def __init__(self):
        self.state = BackupState()
        self.executor = ThreadPoolExecutor(max_workers=CONCURRENT_COPIES)

    def scan_files(self, source: str) -> List[str]:
        """Scan source directory for media files"""
        files = []
        extensions = SUPPORTED_EXTENSIONS
        
        logger.info(f"Scanning source: {source}")
        for subdir in SOURCE_SUBDIRS:
            path = os.path.join(source, subdir)
            if not os.path.exists(path):
                continue
                
            for root, _, filenames in os.walk(path):
                for filename in filenames:
                    ext = os.path.splitext(filename)[1].lower()
                    if ext in extensions:
                        files.append(os.path.join(root, filename))
        
        logger.info(f"Found {len(files)} files")
        return files

    def get_existing_files(self, dest: str) -> Set[str]:
        """Pre-scan destination to get existing files (for fast skip check)"""
        existing = set()
        if os.path.exists(dest):
            for root, _, filenames in os.walk(dest):
                existing.update(filenames)
        return existing

    def calculate_checksum(self, filepath: str) -> str:
        """Calculate xxHash64 checksum of a file"""
        if not ENABLE_CHECKSUM:
            return "skipped"
            
        try:
            hash_func = xxhash.xxh64()
            with open(filepath, 'rb') as f:
                while chunk := f.read(COPY_BUFFER_SIZE):
                    hash_func.update(chunk)
            return hash_func.hexdigest()
        except Exception as e:
            logger.error(f"Checksum calculation failed for {filepath}: {e}")
            return "error"

    def copy_file_sync(self, src: str, dst: str, fname: str) -> Tuple[bool, int, str]:
        """Synchronous file copy with optional checksum verification"""
        copied_bytes = 0
        try:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            
            # 1. Copy file
            with open(src, 'rb') as fsrc:
                with open(dst, 'wb') as fdst:
                    # Pre-allocate if possible
                    try:
                        src_size = os.stat(fsrc.fileno()).st_size
                        copied_bytes = src_size
                        if hasattr(os, 'posix_fallocate'):
                            os.posix_fallocate(fdst.fileno(), 0, src_size)
                    except Exception:
                        pass
                    
                    while True:
                        buf = fsrc.read(COPY_BUFFER_SIZE)
                        if not buf:
                            break
                        fdst.write(buf)
            
            # 2. Copy metadata
            shutil.copystat(src, dst)
            
            # 3. Verify Checksum (if enabled)
            msg = "Success"
            if ENABLE_CHECKSUM:
                src_hash = self.calculate_checksum(src)
                dst_hash = self.calculate_checksum(dst)
                
                if src_hash != dst_hash:
                    logger.error(f"Checksum mismatch for {fname}! Src: {src_hash}, Dst: {dst_hash}")
                    os.remove(dst) # Delete corrupted file
                    return False, 0, "Checksum Mismatch"
                else:
                    msg = "Verified"
            
            logger.info(f"Copied{' & Verified' if ENABLE_CHECKSUM else ''}: {fname}")
            return True, copied_bytes, msg
            
        except Exception as e:
            logger.error(f"Error copying {src}: {e}")
            return False, 0, str(e)

    async def backup_generator(self, source: str, dest: str, lang_code: str = "en"):
        """Async generator for backup process streaming"""
        L = LANG.get(lang_code, LANG['en'])
        
        # 1. Start Logging
        self.state.start()
        logger.info(f"Backup started. Source: {source}, Dest: {dest}")
        
        # 2. Scan
        yield {'type': 'log', 'message': f"{L['scanning']} {source}...", 'level': 'info'}
        files = self.scan_files(source)
        total = len(files)
        
        yield {'type': 'stat', 'key': 'found', 'value': total}
        yield {'type': 'log', 'message': f"{L['indexComplete']} {total} {L['assetsFound']}", 'level': 'success'}
        
        if total == 0:
            yield {'type': 'log', 'message': L['noFiles'], 'level': 'warn'}
            yield {'type': 'done', 'copied': 0, 'skipped': 0, 'errors': 0, 'total': 0}
            return

        # 3. Filter Existing
        existing_files = self.get_existing_files(dest)
        files_to_copy = []
        skipped = 0
        
        for fp in files:
            fname = os.path.basename(fp)
            if fname in existing_files:
                skipped += 1
            else:
                try:
                    mt = os.path.getmtime(fp)
                    dt = datetime.datetime.fromtimestamp(mt)
                    target_path = os.path.join(dest, dt.strftime("%Y"), dt.strftime("%Y-%m-%d"), fname)
                    files_to_copy.append((fp, target_path, fname))
                except:
                    pass
        
        if skipped > 0:
            yield {'type': 'stat', 'key': 'skipped', 'value': skipped}
            yield {'type': 'log', 'message': f"{L.get('skip', 'Skip:')} {skipped}", 'level': 'warn'}

        # 4. Process Copy
        copied, errors = 0, 0
        total_to_copy = len(files_to_copy)
        
        if total_to_copy == 0:
            yield {'type': 'log', 'message': L['complete'], 'level': 'success'}
            yield {'type': 'done', 'copied': 0, 'skipped': skipped, 'errors': 0, 'total': total}
            return
            
        processed = 0
        transferred_bytes = 0
        start_time = time.time()
        
        batch_size = CONCURRENT_COPIES
        
        loop = asyncio.get_event_loop()
        
        for batch_start in range(0, total_to_copy, batch_size):
            # Control Logic
            if self.state.is_stopped:
                yield {'type': 'log', 'message': L.get('stopped', 'Stopped'), 'level': 'warn'}
                yield {'type': 'stopped', 'copied': copied, 'skipped': skipped, 'errors': errors, 'total': total}
                self.state.reset()
                return
            
            while self.state.is_paused:
                yield {'type': 'paused'}
                pause_start = time.time()
                await asyncio.sleep(0.5)
                start_time += (time.time() - pause_start)
                
                if self.state.is_stopped:
                    yield {'type': 'stopped', 'copied': copied, 'skipped': skipped, 'errors': errors, 'total': total}
                    self.state.reset()
                    return

            # Batch Execution
            batch_end = min(batch_start + batch_size, total_to_copy)
            batch = files_to_copy[batch_start:batch_end]
            
            tasks = []
            for src, dst, fname in batch:
                tasks.append(
                    loop.run_in_executor(self.executor, self.copy_file_sync, src, dst, fname)
                )
            
            results = await asyncio.gather(*tasks)
            
            # Process Results
            batch_logs = []
            for i, (success, size, msg) in enumerate(results):
                fname = batch[i][2]
                processed += 1
                if success:
                    copied += 1
                    transferred_bytes += size
                    status_text = f"[{msg}]" if ENABLE_CHECKSUM else ""
                    batch_logs.append({'message': f"{L['copy']} {fname} {status_text}", 'level': 'success'})
                else:
                    errors += 1
                    batch_logs.append({'message': f"{L['error']} {fname} ({msg})", 'level': 'error'})

            # Calc Speed
            elapsed = time.time() - start_time
            speed_mb = 0.0
            if elapsed > 0:
                speed_mb = (transferred_bytes / 1024 / 1024) / elapsed

            # Yield Updates
            pct = int(((processed + skipped) / total) * 100)
            yield {
                'type': 'batch',
                'stats': {'copied': copied, 'skipped': skipped, 'errors': errors},
                'logs': batch_logs,
                'progress': {'percent': pct, 'current': processed + skipped, 'total': total, 'speed': f"{speed_mb:.1f}"}
            }
        
        self.state.reset()
        yield {'type': 'log', 'message': L['complete'], 'level': 'success'}
        yield {'type': 'done', 'copied': copied, 'skipped': skipped, 'errors': errors, 'total': total}

backup_engine = BackupEngine()
