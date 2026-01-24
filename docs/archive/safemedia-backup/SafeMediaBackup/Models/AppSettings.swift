import Foundation

/// 应用设置
struct AppSettings: Codable {
    var enableChecksum: Bool = true
    var concurrentCopies: Int = 4
    var bufferSizeMB: Int = 64
    var language: AppLanguage = .chinese
    
    /// 源目录子文件夹（Sony 相机标准）
    static let sourceSubdirs = ["DCIM", "M4ROOT/CLIP"]
    
    /// 历史记录最大条数
    static let maxHistoryCount = 5
}

/// 语言设置
enum AppLanguage: String, Codable, CaseIterable {
    case english = "en"
    case chinese = "cn"
    
    var displayName: String {
        switch self {
        case .english: return "English"
        case .chinese: return "中文"
        }
    }
}

/// 路径历史记录
struct PathHistory: Codable {
    var sources: [String] = []
    var destinations: [String] = []
    
    mutating func addSource(_ path: String) {
        sources.removeAll { $0 == path }
        sources.insert(path, at: 0)
        if sources.count > AppSettings.maxHistoryCount {
            sources = Array(sources.prefix(AppSettings.maxHistoryCount))
        }
    }
    
    mutating func addDestination(_ path: String) {
        destinations.removeAll { $0 == path }
        destinations.insert(path, at: 0)
        if destinations.count > AppSettings.maxHistoryCount {
            destinations = Array(destinations.prefix(AppSettings.maxHistoryCount))
        }
    }
}

/// 本地化键值文案
enum Localized {
    static func text(_ key: String, _ lang: AppLanguage) -> String {
        let texts: [String: [AppLanguage: String]] = [
            "title": [.english: "PRO MEDIA ARCHIVE", .chinese: "专业影像归档"],
            "subtitle": [.english: "Professional Media Offload", .chinese: "安全媒体备份与导入"],
            "source": [.english: "Source Media", .chinese: "源存储卡"],
            "dest": [.english: "Backup Drive", .chinese: "备份硬盘"],
            "found": [.english: "Found", .chinese: "发现"],
            "copied": [.english: "Copied", .chinese: "已复制"],
            "skipped": [.english: "Skipped", .chinese: "已跳过"],
            "errors": [.english: "Errors", .chinese: "错误"],
            "start": [.english: "Start Backup", .chinese: "开始备份"],
            "pause": [.english: "Pause", .chinese: "暂停"],
            "resume": [.english: "Resume", .chinese: "继续"],
            "stop": [.english: "Stop", .chinese: "停止"],
            "reset": [.english: "Reset", .chinese: "重置"],
            "scanning": [.english: "Scanning...", .chinese: "正在扫描..."],
            "complete": [.english: "Backup complete", .chinese: "备份完成"],
            "noFiles": [.english: "No media files found", .chinese: "未发现媒体文件"],
            "settings": [.english: "Settings", .chinese: "设置"],
            "enableChecksum": [.english: "Enable Checksum Verification", .chinese: "启用校验和验证"],
            "concurrentCopies": [.english: "Concurrent Copies", .chinese: "并发复制数"],
            "successTitle": [.english: "Backup Successful", .chinese: "备份成功"],
            "successDesc": [.english: "All files verified and transferred securely.", .chinese: "所有文件已安全传输并验证。"],
            "newFiles": [.english: "New Files", .chinese: "新文件"],
            "ready": [.english: "Ready", .chinese: "就绪"],
            "processing": [.english: "Processing", .chinese: "处理中"],
            "selectSource": [.english: "Select Source", .chinese: "选择源目录"],
            "selectDest": [.english: "Select Destination", .chinese: "选择目标目录"],
            "confirmStop": [.english: "Stop backup? Files already copied will be kept.", .chinese: "停止备份？已复制的文件将保留。"],
            "insufficientSpace": [.english: "Insufficient disk space", .chinese: "磁盘空间不足"],
        ]
        return texts[key]?[lang] ?? key
    }
}
