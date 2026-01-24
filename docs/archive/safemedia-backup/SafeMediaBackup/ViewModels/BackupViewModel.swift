import Foundation
import SwiftUI
import Combine

/// 主 ViewModel - 管理所有备份状态和操作
@MainActor
class BackupViewModel: ObservableObject {
    // MARK: - Published Properties
    
    @Published var sourcePath: String = ""
    @Published var destinationPath: String = ""
    @Published var state: BackupState = .idle
    @Published var progress: BackupProgress = BackupProgress()
    @Published var settings: AppSettings = AppSettings()
    @Published var pathHistory: PathHistory = PathHistory()
    @Published var logs: [LogEntry] = []
    
    // MARK: - Private Properties
    
    private var backupTask: Task<Void, Never>?
    private let engine: BackupEngine
    private let userDefaults = UserDefaults.standard
    
    // MARK: - Computed Properties
    
    var lang: AppLanguage { settings.language }
    
    func t(_ key: String) -> String {
        Localized.text(key, lang)
    }
    
    var canStart: Bool {
        !sourcePath.isEmpty && !destinationPath.isEmpty && state == .idle
    }
    
    // MARK: - Init
    
    init() {
        self.engine = BackupEngine()
        loadSettings()
        loadHistory()
    }
    
    deinit {
        // No systemMonitorTimer to invalidate
    }
    
    // MARK: - Backup Actions
    
    func startBackup() {
        guard canStart else { return }
        
        let sourceURL = URL(fileURLWithPath: sourcePath)
        let destURL = URL(fileURLWithPath: destinationPath)
        
        // 保存历史
        pathHistory.addSource(sourcePath)
        pathHistory.addDestination(destinationPath)
        saveHistory()
        
        state = .scanning
        progress = BackupProgress()
        logs.removeAll()
        addLog(t("scanning"), .info)
        
        backupTask = Task {
            do {
                // 1. 扫描文件
                let files = try await engine.scanMedia(at: sourceURL)
                progress.totalFiles = files.count
                progress.totalBytes = files.reduce(0) { $0 + $1.fileSize }
                
                if files.isEmpty {
                    addLog(t("noFiles"), .warning)
                    state = .completed
                    return
                }
                
                addLog("\(t("found")) \(files.count) \(files.count == 1 ? "file" : "files")", .success)
                
                // 2. 检查已存在文件
                let existingFiles = await FileScanner().getExistingFiles(at: destURL)
                
                // 3. 检查磁盘空间
                let neededSpace = files.filter { !existingFiles.contains($0.fileName) }
                    .reduce(0) { $0 + $1.fileSize }
                let availableSpace = await engine.getAvailableSpace(at: destURL)
                
                if neededSpace > availableSpace {
                    let neededGB = Double(neededSpace) / 1_073_741_824
                    let availableGB = Double(availableSpace) / 1_073_741_824
                    addLog("\(t("insufficientSpace")): \(String(format: "%.1f", neededGB))GB > \(String(format: "%.1f", availableGB))GB", .error)
                    state = .error(t("insufficientSpace"))
                    return
                }
                
                // 4. 开始复制
                state = .copying
                let startTime = Date()
                
                for try await result in await engine.backup(files: files, to: destURL, existingFiles: existingFiles) {
                    progress.processedFiles += 1
                    progress.currentFile = result.file.fileName
                    
                    if result.skipped {
                        progress.skippedFiles += 1
                    } else if result.success {
                        progress.copiedFiles += 1
                        progress.bytesTransferred += result.bytesWritten
                    } else {
                        progress.errorFiles += 1
                        addLog("❌ \(result.file.fileName): \(result.message)", .error)
                    }
                    
                    // 计算速度
                    let elapsed = Date().timeIntervalSince(startTime)
                    if elapsed > 0 {
                        progress.speed = Double(progress.bytesTransferred) / 1_048_576 / elapsed
                    }
                }
                
                // 完成
                addLog("✅ \(t("complete"))", .success)
                state = .completed
                
            } catch {
                addLog("❌ \(error.localizedDescription)", .error)
                state = .error(error.localizedDescription)
            }
        }
    }
    
    func pauseBackup() {
        Task {
            await engine.pause()
            state = .paused
            addLog("⏸ " + t("pause"), .warning)
        }
    }
    
    func resumeBackup() {
        Task {
            await engine.resume()
            state = .copying
            addLog("▶ " + t("resume"), .info)
        }
    }
    
    func stopBackup() {
        Task {
            await engine.stop()
            backupTask?.cancel()
            state = .stopped
            addLog("⏹ " + t("stop"), .warning)
        }
    }
    
    func reset() {
        backupTask?.cancel()
        Task { await engine.reset() }
        state = .idle
        progress = BackupProgress()
        logs.removeAll()
    }
    
    // MARK: - Path Selection
    
    func selectSource() {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = false
        panel.message = t("selectSource")
        
        if panel.runModal() == .OK, let url = panel.url {
            sourcePath = url.path
        }
    }
    
    func selectDestination() {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = false
        panel.canCreateDirectories = true
        panel.message = t("selectDest")
        
        if panel.runModal() == .OK, let url = panel.url {
            destinationPath = url.path
        }
    }
    
    // MARK: - Settings & History
    
    func toggleLanguage() {
        settings.language = settings.language == .english ? .chinese : .english
        saveSettings()
    }
    
    private func loadSettings() {
        if let data = userDefaults.data(forKey: "settings"),
           let decoded = try? JSONDecoder().decode(AppSettings.self, from: data) {
            settings = decoded
        }
    }
    
    private func saveSettings() {
        if let data = try? JSONEncoder().encode(settings) {
            userDefaults.set(data, forKey: "settings")
        }
    }
    
    private func loadHistory() {
        if let data = userDefaults.data(forKey: "pathHistory"),
           let decoded = try? JSONDecoder().decode(PathHistory.self, from: data) {
            pathHistory = decoded
        }
    }
    
    private func saveHistory() {
        if let data = try? JSONEncoder().encode(pathHistory) {
            userDefaults.set(data, forKey: "pathHistory")
        }
    }
    
    // MARK: - Logging
    
    private func addLog(_ message: String, _ level: LogLevel) {
        logs.append(LogEntry(message: message, level: level))
    }
}

// MARK: - Log Entry

struct LogEntry: Identifiable {
    let id = UUID()
    let timestamp = Date()
    let message: String
    let level: LogLevel
}

enum LogLevel {
    case info, success, warning, error
    
    var color: Color {
        switch self {
        case .info: return .blue
        case .success: return .green
        case .warning: return .orange
        case .error: return .red
        }
    }
}
