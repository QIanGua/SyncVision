export type LangCode = "en" | "cn";
export type ThemeMode = "system" | "light" | "dark";
export type SceneMode = "wedding" | "commercial" | "travel";

type LogTemplateMap = Record<string, string>;

interface LanguagePack {
  title: string;
  subtitle: string;
  verifyLabel: string;
  source: string;
  dest: string;
  sourcePlaceholder: string;
  destPlaceholder: string;
  start: string;
  pause: string;
  resume: string;
  stop: string;
  scanning: string;
  found: string;
  copied: string;
  skipped: string;
  errors: string;
  log: string;
  logLines: string;
  speed: string;
  transferDepth: string;
  assets: string;
  segmentedProgressAria: string;
  ready: string;
  mounted: string;
  manual: string;
  unset: string;
  standby: string;
  noMedia: string;
  waitingTelemetry: string;
  system: string;
  idle: string;
  busy: string;
  threads: string;
  buf: string;
  runtime: string;
  session: string;
  telemetry: string;
  processed: string;
  dropped: string;
  live: string;
  stopped: string;
  statusScanning: string;
  statusRunning: string;
  statusPaused: string;
  statusStopping: string;
  statusFinished: string;
  statusFailed: string;
  langSwitch: string;
  selectSource: string;
  selectDest: string;
  pathHistory: string;
  favoritePath: string;
  unfavoritePath: string;
  theme: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  themeSwitchTitle: string;
  scene: string;
  sceneWedding: string;
  sceneCommercial: string;
  sceneTravel: string;
  sceneSwitchTitle: string;
  jumpFirstError: string;
  summaryTitle: string;
  summaryCopied: string;
  summarySpeed: string;
  summaryDuration: string;
  summaryClose: string;
  toastIngestStartedTitle: string;
  toastIngestStartedDetail: string;
  toastPausedTitle: string;
  toastPausedDetail: string;
  toastResumedTitle: string;
  toastResumedDetail: string;
  toastStoppingTitle: string;
  toastStoppingDetail: string;
  toastStoppedTitle: string;
  toastStoppedDetail: string;
  toastFinishedTitle: string;
  toastFinishedDetail: string;
  toastFailedTitle: string;
  toastFailedDetail: string;
  toastMilestoneTitle: string;
  toastMilestoneDetail: string;
  toastThemeChanged: string;
  toastSceneChanged: string;
  logTemplates: LogTemplateMap;
}

export const LANG: Record<LangCode, LanguagePack> = {
  en: {
    title: "SYNC VISION",
    subtitle: "Photo Ingest Workbench",
    verifyLabel: "xxHash64 Verified",
    source: "Source Card",
    dest: "Archive Drive",
    sourcePlaceholder: "Select SD card volume or media folder",
    destPlaceholder: "Select archive destination",
    start: "Start Ingest",
    pause: "Pause",
    resume: "Resume",
    stop: "Stop",
    scanning: "Scanning source",
    found: "Detected",
    copied: "Copied",
    skipped: "Skipped",
    errors: "Issues",
    log: "Transfer Log",
    logLines: "lines",
    speed: "MB/s",
    transferDepth: "Current progress",
    assets: "files",
    segmentedProgressAria: "Segmented progress bar",
    ready: "READY",
    mounted: "CONNECTED",
    manual: "MANUAL",
    unset: "--",
    standby: "STANDBY",
    noMedia: "No active file transfer",
    waitingTelemetry: "Waiting for transfer updates",
    system: "System",
    idle: "IDLE",
    busy: "ACTIVE",
    threads: "Parallel lanes",
    buf: "Write buffer",
    runtime: "Sampling",
    session: "Session",
    telemetry: "Status feed",
    processed: "processed",
    dropped: "dropped",
    live: "live",
    stopped: "stopped",
    statusScanning: "SCANNING",
    statusRunning: "INGESTING",
    statusPaused: "PAUSED",
    statusStopping: "STOPPING",
    statusFinished: "COMPLETE",
    statusFailed: "ATTENTION",
    langSwitch: "中文",
    selectSource: "Choose source",
    selectDest: "Choose destination",
    pathHistory: "History",
    favoritePath: "Add to favorites",
    unfavoritePath: "Remove favorite",
    theme: "Theme",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    themeSwitchTitle: "Switch theme",
    scene: "Scene",
    sceneWedding: "Wedding",
    sceneCommercial: "Commercial",
    sceneTravel: "Travel",
    sceneSwitchTitle: "Switch scene look",
    jumpFirstError: "Jump to first issue",
    summaryTitle: "Session Summary",
    summaryCopied: "Archived files",
    summarySpeed: "Peak speed",
    summaryDuration: "Duration",
    summaryClose: "Close",
    toastIngestStartedTitle: "Ingest started",
    toastIngestStartedDetail: "Monitoring transfer and verification in real time",
    toastPausedTitle: "Ingest paused",
    toastPausedDetail: "Transfer can resume from the current queue",
    toastResumedTitle: "Ingest resumed",
    toastResumedDetail: "Sync lanes are active again",
    toastStoppingTitle: "Stopping ingest",
    toastStoppingDetail: "Finishing current tasks safely",
    toastStoppedTitle: "Ingest stopped",
    toastStoppedDetail: "You can restart this session anytime",
    toastFinishedTitle: "Ingest complete",
    toastFinishedDetail: "Queued files have been archived",
    toastFailedTitle: "Ingest needs attention",
    toastFailedDetail: "Please check highlighted log entries",
    toastMilestoneTitle: "Progress {percent}%",
    toastMilestoneDetail: "Current file: {fileName}",
    toastThemeChanged: "Theme switched to {themeLabel}",
    toastSceneChanged: "Scene style switched to {sceneLabel}",
    logTemplates: {
      scan_started: "Scanning source: {source}",
      source_detected: "Detected source card: {label}",
      listener_registration_failed: "Event stream unavailable: {error}",
      runtime_profile_load_failed: "Unable to load runtime profile: {error}",
      command_failed: "{action} failed: {error}",
      session_started: "Session #{sessionId} started ({maxWorkers} lanes)",
      scan_complete: "Scan complete: {found} files",
      scan_task_failed: "Scan task failed: {error}",
      no_transferable_media: "No transferable media files found",
      insufficient_space: "Insufficient space. Need {requiredGb} GB, available {freeGb} GB",
      worker_skipped_conflict: "[W{workerId}] {fileName} skipped (conflict policy)",
      worker_skipped_existing: "[W{workerId}] {fileName} skipped (already archived)",
      worker_skip_check_failed: "[W{workerId}] {fileName} skip check failed: {error}",
      worker_copied_verified: "[W{workerId}] {fileName} [{verify}]",
      worker_copy_failed: "[W{workerId}] {fileName} ({error})",
      session_stopped_summary: "Stopped: copied {copied}, skipped {skipped}, errors {errors}, total {total}",
      session_finished_summary: "Finished: copied {copied}, skipped {skipped}, errors {errors}, total {total}",
      session_failed_summary: "Completed with {errors} errors",
      session_stopped_by_user: "Transfer stopped by user",
      session_stopping: "Stopping transfer...",
      session_paused: "Transfer paused",
      session_resumed: "Transfer resumed",
    },
  },
  cn: {
    title: "SYNC VISION",
    subtitle: "摄影素材归档工作台",
    verifyLabel: "xxHash64 校验通过",
    source: "源卡/素材目录",
    dest: "归档盘",
    sourcePlaceholder: "选择 SD 卡卷或素材目录",
    destPlaceholder: "选择归档目标目录",
    start: "开始归档",
    pause: "暂停",
    resume: "继续",
    stop: "停止",
    scanning: "正在扫描来源",
    found: "已发现",
    copied: "已归档",
    skipped: "已跳过",
    errors: "异常",
    log: "传输记录",
    logLines: "行",
    speed: "MB/s",
    transferDepth: "当前进度",
    assets: "个文件",
    segmentedProgressAria: "分段进度条",
    ready: "已识别",
    mounted: "已连接",
    manual: "手动输入",
    unset: "--",
    standby: "待机",
    noMedia: "当前没有活动文件",
    waitingTelemetry: "等待传输状态更新",
    system: "系统",
    idle: "空闲",
    busy: "工作中",
    threads: "并行通道",
    buf: "写入缓存",
    runtime: "采样间隔",
    session: "会话",
    telemetry: "状态采样",
    processed: "已处理",
    dropped: "丢弃",
    live: "实时",
    stopped: "已停止",
    statusScanning: "扫描中",
    statusRunning: "传输中",
    statusPaused: "已暂停",
    statusStopping: "停止中",
    statusFinished: "已完成",
    statusFailed: "异常",
    langSwitch: "EN",
    selectSource: "选择源目录",
    selectDest: "选择目标目录",
    pathHistory: "历史路径",
    favoritePath: "收藏当前路径",
    unfavoritePath: "取消收藏",
    theme: "主题",
    themeSystem: "跟随系统",
    themeLight: "浅色",
    themeDark: "深色",
    themeSwitchTitle: "切换主题",
    scene: "场景",
    sceneWedding: "婚礼",
    sceneCommercial: "商业",
    sceneTravel: "旅拍",
    sceneSwitchTitle: "切换场景风格",
    jumpFirstError: "定位首条异常",
    summaryTitle: "本次归档总结",
    summaryCopied: "归档文件",
    summarySpeed: "峰值速度",
    summaryDuration: "耗时",
    summaryClose: "关闭",
    toastIngestStartedTitle: "归档已开始",
    toastIngestStartedDetail: "正在实时追踪传输与校验",
    toastPausedTitle: "归档已暂停",
    toastPausedDetail: "可随时从当前队列继续",
    toastResumedTitle: "归档已继续",
    toastResumedDetail: "并行通道已重新工作",
    toastStoppingTitle: "正在停止归档",
    toastStoppingDetail: "安全完成当前任务后停止",
    toastStoppedTitle: "归档已停止",
    toastStoppedDetail: "你可以随时重新开始本次任务",
    toastFinishedTitle: "归档完成",
    toastFinishedDetail: "队列素材已写入并完成校验",
    toastFailedTitle: "归档出现异常",
    toastFailedDetail: "请查看日志中的高亮异常项",
    toastMilestoneTitle: "进度 {percent}%",
    toastMilestoneDetail: "当前文件：{fileName}",
    toastThemeChanged: "主题已切换为 {themeLabel}",
    toastSceneChanged: "场景风格已切换为 {sceneLabel}",
    logTemplates: {
      scan_started: "开始扫描来源：{source}",
      source_detected: "已识别源卡：{label}",
      listener_registration_failed: "事件流连接失败：{error}",
      runtime_profile_load_failed: "读取运行参数失败：{error}",
      command_failed: "{action} 执行失败：{error}",
      session_started: "会话 #{sessionId} 已启动（{maxWorkers} 路并行）",
      scan_complete: "扫描完成：共 {found} 个文件",
      scan_task_failed: "扫描任务失败：{error}",
      no_transferable_media: "未发现可归档素材",
      insufficient_space: "空间不足：需要 {requiredGb} GB，可用 {freeGb} GB",
      worker_skipped_conflict: "[W{workerId}] {fileName} 已跳过（重名策略）",
      worker_skipped_existing: "[W{workerId}] {fileName} 已跳过（已归档）",
      worker_skip_check_failed: "[W{workerId}] {fileName} 跳过判断失败：{error}",
      worker_copied_verified: "[W{workerId}] {fileName} [{verify}]",
      worker_copy_failed: "[W{workerId}] {fileName} ({error})",
      session_stopped_summary: "已停止：归档 {copied}，跳过 {skipped}，异常 {errors}，总计 {total}",
      session_finished_summary: "已完成：归档 {copied}，跳过 {skipped}，异常 {errors}，总计 {total}",
      session_failed_summary: "本次完成但有 {errors} 个异常",
      session_stopped_by_user: "用户已停止传输",
      session_stopping: "正在停止传输...",
      session_paused: "传输已暂停",
      session_resumed: "传输已继续",
    },
  },
};
