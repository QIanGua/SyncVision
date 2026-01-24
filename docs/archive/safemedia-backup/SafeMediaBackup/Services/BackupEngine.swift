import Foundation
import CryptoKit

/// 文件扫描器
actor FileScanner {
    
    /// 扫描目录中的媒体文件
    func scanMediaFiles(at sourceURL: URL) async throws -> [MediaFile] {
        var mediaFiles: [MediaFile] = []
        let fileManager = FileManager.default
        let supportedExtensions = MediaType.supportedExtensions
        
        // 扫描标准 Sony 目录
        for subdir in AppSettings.sourceSubdirs {
            let subdirURL = sourceURL.appendingPathComponent(subdir)
            guard fileManager.fileExists(atPath: subdirURL.path) else { continue }
            
            let enumerator = fileManager.enumerator(
                at: subdirURL,
                includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey],
                options: [.skipsHiddenFiles]
            )
            
            while let fileURL = enumerator?.nextObject() as? URL {
                guard let resourceValues = try? fileURL.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey, .contentModificationDateKey]),
                      resourceValues.isRegularFile == true else { continue }
                
                let ext = fileURL.pathExtension.lowercased()
                guard supportedExtensions.contains(ext) else { continue }
                
                let mediaType = MediaType.allCases.first { $0.rawValue.lowercased() == ext } ?? .jpg
                
                let mediaFile = MediaFile(
                    sourceURL: fileURL,
                    fileName: fileURL.lastPathComponent,
                    fileSize: Int64(resourceValues.fileSize ?? 0),
                    captureDate: resourceValues.contentModificationDate ?? Date(),
                    fileType: mediaType
                )
                mediaFiles.append(mediaFile)
            }
        }
        
        return mediaFiles.sorted { $0.captureDate < $1.captureDate }
    }
    
    /// 检查目标目录中已存在的文件
    func getExistingFiles(at destinationURL: URL) async -> Set<String> {
        var existing = Set<String>()
        let fileManager = FileManager.default
        
        guard fileManager.fileExists(atPath: destinationURL.path) else { return existing }
        
        let enumerator = fileManager.enumerator(
            at: destinationURL,
            includingPropertiesForKeys: nil,
            options: [.skipsHiddenFiles]
        )
        
        while let fileURL = enumerator?.nextObject() as? URL {
            existing.insert(fileURL.lastPathComponent)
        }
        
        return existing
    }
}

/// 文件复制结果
struct CopyResult {
    let file: MediaFile
    let success: Bool
    let skipped: Bool
    let bytesWritten: Int64
    let message: String
}

/// 备份引擎
actor BackupEngine {
    private var isPaused = false
    private var isStopped = false
    private let scanner = FileScanner()
    private let settings: AppSettings
    
    init(settings: AppSettings = AppSettings()) {
        self.settings = settings
    }
    
    func pause() { isPaused = true }
    func resume() { isPaused = false }
    func stop() { isStopped = true }
    func reset() {
        isPaused = false
        isStopped = false
    }
    
    /// 扫描媒体文件
    func scanMedia(at source: URL) async throws -> [MediaFile] {
        try await scanner.scanMediaFiles(at: source)
    }
    
    /// 执行备份，返回异步流
    func backup(
        files: [MediaFile],
        to destination: URL,
        existingFiles: Set<String>
    ) -> AsyncThrowingStream<CopyResult, Error> {
        AsyncThrowingStream { continuation in
            Task {
                await self.reset()
                
                for file in files {
                    // 检查停止
                    if await self.isStopped {
                        continuation.finish()
                        return
                    }
                    
                    // 检查暂停
                    while await self.isPaused {
                        try? await Task.sleep(for: .milliseconds(100))
                        if await self.isStopped {
                            continuation.finish()
                            return
                        }
                    }
                    
                    // 检查是否跳过
                    if existingFiles.contains(file.fileName) {
                        continuation.yield(CopyResult(
                            file: file,
                            success: true,
                            skipped: true,
                            bytesWritten: 0,
                            message: "Skipped"
                        ))
                        continue
                    }
                    
                    // 复制文件
                    let result = await self.copyFile(file, to: destination)
                    continuation.yield(result)
                }
                
                continuation.finish()
            }
        }
    }
    
    /// 复制单个文件
    private func copyFile(_ file: MediaFile, to destination: URL) async -> CopyResult {
        let destURL = file.destinationURL(relativeTo: destination)
        let fileManager = FileManager.default
        
        do {
            // 创建目录
            try fileManager.createDirectory(
                at: destURL.deletingLastPathComponent(),
                withIntermediateDirectories: true
            )
            
            // 复制文件
            try fileManager.copyItem(at: file.sourceURL, to: destURL)
            
            // 校验 (如果启用)
            if settings.enableChecksum {
                let sourceHash = try await calculateHash(for: file.sourceURL)
                let destHash = try await calculateHash(for: destURL)
                
                if sourceHash != destHash {
                    try? fileManager.removeItem(at: destURL)
                    return CopyResult(
                        file: file,
                        success: false,
                        skipped: false,
                        bytesWritten: 0,
                        message: "Checksum mismatch"
                    )
                }
            }
            
            return CopyResult(
                file: file,
                success: true,
                skipped: false,
                bytesWritten: file.fileSize,
                message: settings.enableChecksum ? "Verified" : "Copied"
            )
            
        } catch {
            return CopyResult(
                file: file,
                success: false,
                skipped: false,
                bytesWritten: 0,
                message: error.localizedDescription
            )
        }
    }
    
    /// 计算文件哈希 (SHA256)
    private func calculateHash(for url: URL) async throws -> String {
        let bufferSize = 1024 * 1024 // 1MB
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        
        var hasher = SHA256()
        
        while autoreleasepool(invoking: {
            guard let data = try? handle.read(upToCount: bufferSize), !data.isEmpty else {
                return false
            }
            hasher.update(data: data)
            return true
        }) { }
        
        let digest = hasher.finalize()
        return digest.map { String(format: "%02x", $0) }.joined()
    }
    
    /// 获取可用磁盘空间
    func getAvailableSpace(at url: URL) -> Int64 {
        do {
            let values = try url.resourceValues(forKeys: [.volumeAvailableCapacityKey])
            return Int64(values.volumeAvailableCapacity ?? 0)
        } catch {
            return 0
        }
    }
}
