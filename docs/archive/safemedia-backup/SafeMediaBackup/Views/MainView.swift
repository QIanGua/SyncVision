import SwiftUI

/// 主界面 - 极致打磨版
/// 设计理念：温暖、专业、愉悦
struct MainView: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    // 定义品牌色系
    private let brandOrange = Color(red: 1.0, green: 0.45, blue: 0.0)
    private let brandBlue = Color(red: 0.2, green: 0.5, blue: 1.0)
    private let backgroundBase = Color(red: 0.95, green: 0.95, blue: 0.97)
    
    var body: some View {
        ZStack {
            // 背景：柔和的渐变，温暖而不刺眼
            LinearGradient(
                colors: [
                    Color(red: 0.97, green: 0.96, blue: 0.98),
                    Color(red: 0.94, green: 0.94, blue: 0.96)
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()
            
            // 装饰性光晕：增加空间感和高级感
            GeometryReader { geo in
                Circle()
                    .fill(RadialGradient(colors: [brandOrange.opacity(0.08), .clear], center: .center, startRadius: 0, endRadius: 250))
                    .frame(width: 500, height: 500)
                    .offset(x: -100, y: -50)
                
                Circle()
                    .fill(RadialGradient(colors: [brandBlue.opacity(0.04), .clear], center: .center, startRadius: 0, endRadius: 200))
                    .frame(width: 400, height: 400)
                    .offset(x: geo.size.width - 200, y: geo.size.height - 250)
            }
            
            VStack(spacing: 0) {
                // Header: 品牌识别
                HeaderSection()
                
                // 主体内容
                VStack(spacing: 20) {
                    // 路径选择区：核心交互
                    PathSelectionArea()
                    
                    // 统计概览：四等分视觉平衡
                    StatsOverview()
                    
                    // 动态内容区
                    DynamicContentArea()
                        .frame(maxHeight: .infinity)
                    
                    // 底部操作区
                    BottomActionArea()
                }
                .padding(.horizontal, 32)
                .padding(.bottom, 24)
                .padding(.top, 12)
            }
        }
        .frame(minWidth: 880, minHeight: 680)
        .preferredColorScheme(.light)
        .animation(.spring(response: 0.35, dampingFraction: 0.85), value: viewModel.state)
    }
}

// MARK: - Header Section

struct HeaderSection: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        HStack(alignment: .center) {
            // Logo 区域：强品牌识别
            HStack(spacing: 14) {
                ZStack {
                    // 多层阴影创造立体感
                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                        .fill(
                            LinearGradient(
                                colors: [Color(red: 1.0, green: 0.5, blue: 0.1), Color(red: 1.0, green: 0.35, blue: 0.0)],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                        .frame(width: 38, height: 38)
                        .shadow(color: Color.orange.opacity(0.25), radius: 8, x: 0, y: 4)
                        .shadow(color: Color.orange.opacity(0.1), radius: 2, x: 0, y: 1)
                    
                    Image(systemName: "camera.aperture")
                        .font(.system(size: 17, weight: .semibold))
                        .foregroundColor(.white)
                }
                
                VStack(alignment: .leading, spacing: 1) {
                    Text(viewModel.t("title"))
                        .font(.system(size: 16, weight: .bold, design: .rounded))
                        .foregroundColor(Color(red: 0.15, green: 0.15, blue: 0.2))
                    Text(viewModel.t("subtitle"))
                        .font(.system(size: 10, weight: .medium))
                        .foregroundColor(.secondary.opacity(0.6))
                }
            }
            
            Spacer()
            
            // 语言切换：极简触控
            Button(action: { withAnimation(.spring(response: 0.25)) { viewModel.toggleLanguage() } }) {
                Text(viewModel.lang == .english ? "中" : "EN")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundColor(.secondary)
                    .frame(width: 32, height: 32)
                    .background(Circle().fill(Color.white.opacity(0.6)))
                    .overlay(Circle().stroke(Color.black.opacity(0.04), lineWidth: 1))
            }
            .buttonStyle(.plain)
            .contentShape(Circle())
        }
        .padding(.horizontal, 32)
        .padding(.vertical, 18)
    }
}

// MARK: - Path Selection Area

struct PathSelectionArea: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        HStack(spacing: 16) {
            PathInputCard(
                icon: "sdcard.fill",
                title: viewModel.t("source"),
                placeholder: viewModel.t("selectSource"),
                path: $viewModel.sourcePath,
                history: viewModel.pathHistory.sources,
                onBrowse: viewModel.selectSource,
                accentColor: Color(red: 1.0, green: 0.45, blue: 0.0),
                isSource: true
            )
            
            // 箭头指示器：暗示数据流向
            ZStack {
                Circle()
                    .fill(Color.white)
                    .frame(width: 32, height: 32)
                    .shadow(color: .black.opacity(0.04), radius: 4, y: 2)
                Image(systemName: "arrow.right")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(.secondary.opacity(0.3))
            }
            
            PathInputCard(
                icon: "externaldrive.fill",
                title: viewModel.t("dest"),
                placeholder: viewModel.t("selectDest"),
                path: $viewModel.destinationPath,
                history: viewModel.pathHistory.destinations,
                onBrowse: viewModel.selectDestination,
                accentColor: Color(red: 0.2, green: 0.5, blue: 1.0),
                isSource: false
            )
        }
    }
}

struct PathInputCard: View {
    let icon: String
    let title: String
    let placeholder: String
    @Binding var path: String
    let history: [String]
    let onBrowse: () -> Void
    let accentColor: Color
    let isSource: Bool
    
    @State private var isHovered = false
    
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            // 标签行
            HStack {
                HStack(spacing: 6) {
                    Image(systemName: icon)
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(accentColor)
                    Text(title)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(.secondary.opacity(0.7))
                }
                
                Spacer()
                
                // 历史记录下拉
                if !history.isEmpty {
                    Menu {
                        ForEach(history, id: \.self) { item in
                            Button(action: { path = item }) {
                                Text(item)
                                    .lineLimit(1)
                            }
                        }
                    } label: {
                        Image(systemName: "clock.arrow.circlepath")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(.secondary.opacity(0.4))
                    }
                    .menuStyle(.borderlessButton)
                    .frame(width: 20)
                }
            }
            
            // 路径输入区域
            HStack(spacing: 0) {
                Text(path.isEmpty ? placeholder : path)
                    .font(.system(size: 12, weight: path.isEmpty ? .regular : .medium, design: .monospaced))
                    .foregroundColor(path.isEmpty ? .secondary.opacity(0.35) : .primary.opacity(0.75))
                    .lineLimit(1)
                    .truncationMode(.middle)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, 14)
                
                // 浏览按钮
                Button(action: onBrowse) {
                    Image(systemName: "folder.fill")
                        .font(.system(size: 13, weight: .medium))
                        .foregroundColor(accentColor)
                        .frame(width: 40, height: 40)
                        .background(accentColor.opacity(isHovered ? 0.12 : 0.06))
                        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                }
                .buttonStyle(.plain)
                .padding(.trailing, 4)
            }
            .frame(height: 48)
            .background(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(Color.white)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .stroke(isHovered ? accentColor.opacity(0.3) : Color.black.opacity(0.04), lineWidth: 1.5)
            )
            .shadow(color: .black.opacity(isHovered ? 0.06 : 0.02), radius: isHovered ? 8 : 4, y: isHovered ? 4 : 2)
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .fill(Color.white.opacity(0.5))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(Color.white.opacity(0.8), lineWidth: 1)
        )
        .onHover { hovering in
            withAnimation(.easeOut(duration: 0.15)) { isHovered = hovering }
        }
    }
}

// MARK: - Stats Overview

struct StatsOverview: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        HStack(spacing: 12) {
            StatCard(
                label: viewModel.t("found"),
                value: viewModel.progress.totalFiles,
                icon: "doc.text.magnifyingglass",
                color: Color(red: 0.55, green: 0.35, blue: 0.85), // 紫色
                delay: 0
            )
            StatCard(
                label: viewModel.t("copied"),
                value: viewModel.progress.copiedFiles,
                icon: "checkmark.circle.fill",
                color: Color(red: 0.2, green: 0.78, blue: 0.35), // 绿色
                delay: 0.05
            )
            StatCard(
                label: viewModel.t("skipped"),
                value: viewModel.progress.skippedFiles,
                icon: "arrow.right.arrow.left.circle.fill",
                color: Color(red: 1.0, green: 0.6, blue: 0.0), // 橙色
                delay: 0.1
            )
            StatCard(
                label: viewModel.t("errors"),
                value: viewModel.progress.errorFiles,
                icon: "exclamationmark.triangle.fill",
                color: Color(red: 1.0, green: 0.3, blue: 0.3), // 红色
                delay: 0.15
            )
        }
    }
}

struct StatCard: View {
    let label: String
    let value: Int
    let icon: String
    let color: Color
    let delay: Double
    
    var body: some View {
        VStack(spacing: 6) {
            // 数值：醒目大字
            Text("\(value)")
                .font(.system(size: 26, weight: .bold, design: .rounded))
                .foregroundColor(value > 0 ? color : .secondary.opacity(0.15))
            
            // 标签：小而清晰
            HStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.system(size: 9, weight: .semibold))
                Text(label)
                    .font(.system(size: 10, weight: .bold))
            }
            .foregroundColor(.secondary.opacity(0.5))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.white)
                .shadow(color: .black.opacity(0.02), radius: 6, y: 3)
        )
        .overlay(
            // 顶部彩色指示条
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(value > 0 ? color.opacity(0.1) : .clear)
                .mask(
                    VStack {
                        Rectangle().frame(height: 3)
                        Spacer()
                    }
                )
        )
    }
}

// MARK: - Dynamic Content Area

struct DynamicContentArea: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        ZStack {
            switch viewModel.state {
            case .idle, .stopped:
                IdleStateView()
            case .scanning:
                ScanningStateView()
            case .copying, .paused:
                CopyingStateView()
            case .completed:
                CompletedStateView()
            case .error(let message):
                ErrorStateView(message: message)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - State Views

struct IdleStateView: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        VStack(spacing: 14) {
            ZStack {
                Circle()
                    .stroke(Color.secondary.opacity(0.08), lineWidth: 2)
                    .frame(width: 64, height: 64)
                Image(systemName: "arrow.down.doc")
                    .font(.system(size: 24, weight: .light))
                    .foregroundColor(.secondary.opacity(0.2))
            }
            
            Text(viewModel.t("ready"))
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(.secondary.opacity(0.4))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .strokeBorder(style: StrokeStyle(lineWidth: 1.5, dash: [6, 4]))
                .foregroundColor(.secondary.opacity(0.08))
        )
    }
}

struct ScanningStateView: View {
    @EnvironmentObject var viewModel: BackupViewModel
    @State private var rotation: Double = 0
    
    var body: some View {
        VStack(spacing: 16) {
            ZStack {
                Circle()
                    .stroke(Color.orange.opacity(0.15), lineWidth: 3)
                    .frame(width: 64, height: 64)
                
                Circle()
                    .trim(from: 0, to: 0.3)
                    .stroke(Color.orange, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                    .frame(width: 64, height: 64)
                    .rotationEffect(.degrees(rotation))
                
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 22, weight: .medium))
                    .foregroundColor(.orange)
            }
            
            Text(viewModel.t("scanning"))
                .font(.system(size: 14, weight: .semibold))
                .foregroundColor(.primary.opacity(0.7))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color.orange.opacity(0.03))
        )
        .onAppear {
            withAnimation(.linear(duration: 1).repeatForever(autoreverses: false)) {
                rotation = 360
            }
        }
    }
}

struct CopyingStateView: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        VStack(spacing: 20) {
            // 文件信息
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text("TRANSFERRING")
                        .font(.system(size: 9, weight: .black))
                        .foregroundColor(.secondary.opacity(0.4))
                        .kerning(1)
                    Text(viewModel.progress.currentFile)
                        .font(.system(size: 12, weight: .medium, design: .monospaced))
                        .foregroundColor(.primary.opacity(0.6))
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
                
                Spacer()
                
                // 速度指示
                VStack(alignment: .trailing, spacing: 2) {
                    Text(String(format: "%.1f", viewModel.progress.speed))
                        .font(.system(size: 22, weight: .bold, design: .rounded))
                        .foregroundColor(Color(red: 1.0, green: 0.45, blue: 0.0))
                    Text("MB/s")
                        .font(.system(size: 9, weight: .bold))
                        .foregroundColor(.secondary.opacity(0.4))
                }
            }
            
            // 进度条
            VStack(spacing: 8) {
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        // 背景轨道
                        RoundedRectangle(cornerRadius: 4)
                            .fill(Color.black.opacity(0.04))
                        
                        // 进度填充
                        RoundedRectangle(cornerRadius: 4)
                            .fill(
                                LinearGradient(
                                    colors: [Color(red: 1.0, green: 0.55, blue: 0.1), Color(red: 1.0, green: 0.4, blue: 0.0)],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: max(0, geo.size.width * viewModel.progress.percent / 100))
                            .shadow(color: Color.orange.opacity(0.3), radius: 4, x: 0, y: 0)
                    }
                }
                .frame(height: 8)
                
                // 进度数字
                HStack {
                    Text("\(Int(viewModel.progress.percent))%")
                        .font(.system(size: 11, weight: .bold, design: .rounded))
                        .foregroundColor(.secondary.opacity(0.5))
                    
                    Spacer()
                    
                    Text("\(viewModel.progress.processedFiles) / \(viewModel.progress.totalFiles)")
                        .font(.system(size: 11, weight: .medium, design: .monospaced))
                        .foregroundColor(.secondary.opacity(0.4))
                }
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color.white)
                .shadow(color: Color.orange.opacity(0.06), radius: 16, y: 8)
        )
    }
}

struct CompletedStateView: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        HStack(spacing: 32) {
            // 成功动画圆环
            ZStack {
                Circle()
                    .stroke(Color.green.opacity(0.1), lineWidth: 8)
                    .frame(width: 90, height: 90)
                
                Circle()
                    .trim(from: 0, to: 1)
                    .stroke(
                        LinearGradient(colors: [Color.green.opacity(0.6), Color.green], startPoint: .topLeading, endPoint: .bottomTrailing),
                        style: StrokeStyle(lineWidth: 8, lineCap: .round)
                    )
                    .frame(width: 90, height: 90)
                    .rotationEffect(.degrees(-90))
                
                Image(systemName: "checkmark")
                    .font(.system(size: 32, weight: .bold))
                    .foregroundColor(.green)
            }
            
            // 结果详情
            VStack(alignment: .leading, spacing: 8) {
                Text(viewModel.t("successTitle"))
                    .font(.system(size: 20, weight: .bold, design: .rounded))
                    .foregroundColor(.primary)
                
                Text(viewModel.t("successDesc"))
                    .font(.system(size: 12))
                    .foregroundColor(.secondary.opacity(0.6))
                
                HStack(spacing: 24) {
                    ResultStat(value: viewModel.progress.copiedFiles, label: viewModel.t("newFiles"), color: .green)
                    ResultStat(value: viewModel.progress.skippedFiles, label: viewModel.t("skipped"), color: .orange)
                }
                .padding(.top, 6)
            }
        }
        .padding(28)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color.white)
                .shadow(color: Color.green.opacity(0.08), radius: 20, y: 10)
        )
    }
}

struct ResultStat: View {
    let value: Int
    let label: String
    let color: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("\(value)")
                .font(.system(size: 22, weight: .bold, design: .rounded))
                .foregroundColor(color)
            Text(label)
                .font(.system(size: 10, weight: .bold))
                .foregroundColor(.secondary.opacity(0.4))
        }
    }
}

struct ErrorStateView: View {
    let message: String
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 36))
                .foregroundColor(.red.opacity(0.8))
            
            Text(message)
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(.primary.opacity(0.7))
                .multilineTextAlignment(.center)
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color.red.opacity(0.03))
                .overlay(
                    RoundedRectangle(cornerRadius: 24, style: .continuous)
                        .stroke(Color.red.opacity(0.1), lineWidth: 1)
                )
        )
    }
}

// MARK: - Bottom Action Area

struct BottomActionArea: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        VStack(spacing: 14) {
            // 日志状态栏
            LogBar()
            
            // 操作按钮
            ActionButtons()
        }
    }
}

struct LogBar: View {
    @EnvironmentObject var viewModel: BackupViewModel
    
    var body: some View {
        HStack(spacing: 10) {
            // 状态指示点
            Circle()
                .fill(statusColor)
                .frame(width: 6, height: 6)
            
            Text(viewModel.logs.last?.message ?? viewModel.t("ready"))
                .font(.system(size: 11, weight: .medium, design: .monospaced))
                .foregroundColor(.secondary.opacity(0.5))
                .lineLimit(1)
            
            Spacer()
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .fill(Color.black.opacity(0.02))
        )
    }
    
    private var statusColor: Color {
        switch viewModel.state {
        case .copying, .scanning: return .green
        case .paused: return .orange
        case .error: return .red
        default: return .secondary.opacity(0.3)
        }
    }
}

struct ActionButtons: View {
    @EnvironmentObject var viewModel: BackupViewModel
    @State private var isHovered = false
    
    var body: some View {
        HStack(spacing: 12) {
            // 重置按钮
            if viewModel.state != .idle {
                Button(action: { withAnimation { viewModel.reset() } }) {
                    Image(systemName: "arrow.counterclockwise")
                        .font(.system(size: 14, weight: .bold))
                        .foregroundColor(.secondary.opacity(0.5))
                        .frame(width: 48, height: 48)
                        .background(Circle().fill(Color.white))
                        .shadow(color: .black.opacity(0.04), radius: 4, y: 2)
                }
                .buttonStyle(.plain)
            }
            
            // 主操作按钮
            if viewModel.state == .copying || viewModel.state == .paused {
                HStack(spacing: 12) {
                    // 暂停/继续
                    Button(action: {
                        withAnimation {
                            if viewModel.state == .paused { viewModel.resumeBackup() }
                            else { viewModel.pauseBackup() }
                        }
                    }) {
                        HStack(spacing: 8) {
                            Image(systemName: viewModel.state == .paused ? "play.fill" : "pause.fill")
                                .font(.system(size: 13))
                            Text((viewModel.state == .paused ? viewModel.t("resume") : viewModel.t("pause")).uppercased())
                                .font(.system(size: 13, weight: .bold))
                        }
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .frame(height: 48)
                        .background(
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .fill(Color(red: 1.0, green: 0.45, blue: 0.0))
                        )
                        .shadow(color: Color.orange.opacity(0.3), radius: 10, y: 5)
                    }
                    .buttonStyle(.plain)
                    
                    // 停止
                    Button(action: { withAnimation { viewModel.stopBackup() } }) {
                        Image(systemName: "xmark")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundColor(.red.opacity(0.7))
                            .frame(width: 48, height: 48)
                            .background(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .fill(Color.red.opacity(0.06))
                            )
                    }
                    .buttonStyle(.plain)
                }
            } else {
                // 开始按钮
                Button(action: { withAnimation { viewModel.startBackup() } }) {
                    HStack(spacing: 10) {
                        Image(systemName: "play.fill")
                            .font(.system(size: 14))
                        Text(viewModel.t("start").uppercased())
                            .font(.system(size: 14, weight: .black))
                            .kerning(1)
                    }
                    .foregroundColor(viewModel.canStart ? .white : .secondary.opacity(0.3))
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
                    .background(
                        RoundedRectangle(cornerRadius: 16, style: .continuous)
                            .fill(
                                viewModel.canStart
                                    ? LinearGradient(colors: [Color(red: 1.0, green: 0.5, blue: 0.1), Color(red: 1.0, green: 0.4, blue: 0.0)], startPoint: .topLeading, endPoint: .bottomTrailing)
                                    : LinearGradient(colors: [Color.secondary.opacity(0.08)], startPoint: .top, endPoint: .bottom)
                            )
                    )
                    .shadow(color: viewModel.canStart ? Color.orange.opacity(0.35) : .clear, radius: 12, y: 6)
                    .scaleEffect(isHovered && viewModel.canStart ? 1.01 : 1.0)
                }
                .buttonStyle(.plain)
                .disabled(!viewModel.canStart)
                .onHover { h in withAnimation(.easeOut(duration: 0.15)) { isHovered = h } }
            }
        }
    }
}
