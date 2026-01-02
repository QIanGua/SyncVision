import Foundation

/// 支持的媒体文件类型
enum MediaType: String, CaseIterable, Codable {
    case arw = "ARW"   // Sony RAW
    case jpg = "JPG"
    case jpeg = "JPEG"
    case heic = "HEIC"
    case hif = "HIF"
    case mp4 = "MP4"
    case mov = "MOV"
    
    var icon: String {
        switch self {
        case .arw: return "camera.aperture"
        case .jpg, .jpeg, .heic, .hif: return "photo"
        case .mp4, .mov: return "video"
        }
    }
    
    static var supportedExtensions: Set<String> {
        Set(allCases.map { $0.rawValue.lowercased() })
    }
}

/// 媒体文件模型
struct MediaFile: Identifiable, Hashable {
    let id = UUID()
    let sourceURL: URL
    let fileName: String
    let fileSize: Int64
    let captureDate: Date
    let fileType: MediaType
    
    /// 生成目标路径：YYYY/YYYY-MM-DD/filename
    func destinationURL(relativeTo baseURL: URL) -> URL {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy"
        let year = formatter.string(from: captureDate)
        formatter.dateFormat = "yyyy-MM-dd"
        let dateFolder = formatter.string(from: captureDate)
        
        return baseURL
            .appendingPathComponent(year)
            .appendingPathComponent(dateFolder)
            .appendingPathComponent(fileName)
    }
    
    /// 格式化文件大小
    var formattedSize: String {
        ByteCountFormatter.string(fromByteCount: fileSize, countStyle: .file)
    }
}

/// 复制状态
enum CopyStatus: Equatable {
    case pending
    case copying
    case verifying
    case completed
    case skipped
    case failed(String)
}

/// 备份任务状态
enum BackupState: Equatable {
    case idle
    case scanning
    case copying
    case paused
    case completed
    case stopped
    case error(String)
}

/// 备份进度
struct BackupProgress {
    var totalFiles: Int = 0
    var processedFiles: Int = 0
    var copiedFiles: Int = 0
    var skippedFiles: Int = 0
    var errorFiles: Int = 0
    var bytesTransferred: Int64 = 0
    var totalBytes: Int64 = 0
    var currentFile: String = ""
    var speed: Double = 0  // MB/s
    
    var percent: Double {
        guard totalFiles > 0 else { return 0 }
        return Double(processedFiles) / Double(totalFiles) * 100
    }
}
