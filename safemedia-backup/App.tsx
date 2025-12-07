import React, { useState, useCallback, useEffect, useRef } from 'react';
import { 
  HardDrive, 
  Play, 
  Search, 
  RefreshCw, 
  CheckCircle2, 
  Folder,
  ArrowRight,
  Command,
  Cpu,
  Shield,
  Database
} from 'lucide-react';
import { BackupStatus, LogEntry, BackupStats, DirectoryConfig } from './types';
import { ProgressBar } from './components/ProgressBar';
import { ConsoleLog } from './components/ConsoleLog';
import { SummaryChart } from './components/SummaryChart';
import { CountUp } from './components/CountUp';

// --- Mock Data ---
const MOCK_FILES = [
  'DSC00124.ARW', 'DSC00124.JPG', 'DSC00125.ARW', 'DSC00125.JPG', 
  'C0012.MP4', 'C0013.MP4', 'DSC00126.ARW', 'DSC00127.ARW',
  'DSC08221.ARW', 'DSC08222.ARW', 'A7R_001.MOV', 'PROXY_01.MP4'
];

const App: React.FC = () => {
  // --- State ---
  const [status, setStatus] = useState<BackupStatus>(BackupStatus.IDLE);
  const [config, setConfig] = useState<DirectoryConfig>({
    sourcePath: '/Volumes/Untitled',
    destPath: '/Volumes/G-DRIVE ArmorATD/A7RV'
  });
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<BackupStats>({
    totalFiles: 0,
    copied: 0,
    skipped: 0,
    errors: 0,
    processed: 0
  });

  const processInterval = useRef<number | null>(null);

  // --- Helpers ---
  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    const now = new Date();
    const timeString = now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: timeString,
      message,
      type
    };
    setLogs(prev => [...prev, newLog]);
  }, []);

  // --- Actions ---
  const handleScan = useCallback(() => {
    if (!config.sourcePath || !config.destPath) {
      addLog('Please specify both source and destination paths.', 'error');
      return;
    }

    setStatus(BackupStatus.SCANNING);
    addLog(`Scanning volume: ${config.sourcePath}`, 'info');
    
    setTimeout(() => {
      const foundFiles = Math.floor(Math.random() * 200) + 120; 
      setStats(prev => ({ ...prev, totalFiles: foundFiles }));
      addLog(`Index complete. ${foundFiles} assets found.`, 'success');
      setStatus(BackupStatus.READY_TO_COPY);
    }, 1500);
  }, [config, addLog]);

  const handleBackup = useCallback(() => {
    if (status !== BackupStatus.READY_TO_COPY) return;

    setStatus(BackupStatus.COPYING);
    addLog(`Initializing secure transfer to: ${config.destPath}`, 'info');

    let processedCount = 0;
    const total = stats.totalFiles;

    processInterval.current = window.setInterval(() => {
      if (processedCount >= total) {
        if (processInterval.current) clearInterval(processInterval.current);
        setStatus(BackupStatus.COMPLETED);
        addLog('Backup complete. Checksums verified.', 'success');
        return;
      }

      processedCount++;
      const isSkip = Math.random() > 0.6; 
      const isError = Math.random() > 0.99; 
      
      const currentFile = MOCK_FILES[Math.floor(Math.random() * MOCK_FILES.length)];
      const uniqueName = `${currentFile.split('.')[0]}_${processedCount}.${currentFile.split('.')[1]}`;

      let type: LogEntry['type'] = 'info';
      let msg = '';

      setStats(prev => {
        const newStats = { ...prev, processed: processedCount };
        if (isError) {
            newStats.errors += 1;
            type = 'error';
            msg = `Error: ${uniqueName}`;
        } else if (isSkip) {
            newStats.skipped += 1;
            type = 'warning';
            msg = `Skip: ${uniqueName}`;
        } else {
            newStats.copied += 1;
            type = 'success';
            msg = `Copy: ${uniqueName}`;
        }
        return newStats;
      });

      addLog(msg, type);

    }, 30); 
  }, [status, config.destPath, stats.totalFiles, addLog]);

  const handleReset = () => {
    setStatus(BackupStatus.IDLE);
    setStats({ totalFiles: 0, copied: 0, skipped: 0, errors: 0, processed: 0 });
    setLogs([]);
    if (processInterval.current) clearInterval(processInterval.current);
  };

  useEffect(() => {
    return () => {
      if (processInterval.current) clearInterval(processInterval.current);
    };
  }, []);

  const progressPercentage = stats.totalFiles > 0 ? (stats.processed / stats.totalFiles) * 100 : 0;
  const isWorking = status === BackupStatus.SCANNING || status === BackupStatus.COPYING;
  const isCompleted = status === BackupStatus.COMPLETED;

  return (
    <div className="h-screen flex overflow-hidden text-zinc-300 text-[13px] selection:bg-[#FF6363]/30">
      
      {/* Left Sidebar - Raycast Extension List Style */}
      <aside className="w-64 bg-[#121212] border-r border-white/5 flex flex-col">
        <div className="p-4 border-b border-white/5 h-14 flex items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 bg-[#FF6363] rounded-md flex items-center justify-center shadow-[0_0_12px_rgba(255,99,99,0.3)]">
               <Shield className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-semibold text-white tracking-tight">SafeMedia</span>
          </div>
        </div>

        <div className="flex-1 py-2 overflow-y-auto">
          <div className="px-3 pb-2 pt-2 text-[10px] font-medium text-zinc-500 uppercase tracking-wider">Configuration</div>
          
          <div className="px-2 space-y-0.5">
            <div className="flex items-center gap-3 px-3 py-2 rounded-md bg-white/5 text-white border border-white/5">
               <Database className="w-4 h-4 text-[#FF6363]" />
               <span>Source & Dest</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2 rounded-md text-zinc-500 hover:bg-white/5 hover:text-zinc-300 transition-colors cursor-pointer">
               <Cpu className="w-4 h-4" />
               <span>Advanced Settings</span>
            </div>
          </div>

          <div className="mt-6 px-3 pb-2 text-[10px] font-medium text-zinc-500 uppercase tracking-wider">Status</div>
           <div className="px-2">
            <div className={`flex items-center gap-3 px-3 py-2 rounded-md border border-transparent ${isWorking ? 'text-[#FF6363] bg-[#FF6363]/10' : 'text-zinc-500'}`}>
               <div className={`w-1.5 h-1.5 rounded-full ${isWorking ? 'bg-[#FF6363] animate-pulse' : 'bg-zinc-700'}`}></div>
               <span>
                  {status === BackupStatus.IDLE ? 'Idle' : 
                   status === BackupStatus.COMPLETED ? 'Finished' : 'Running'}
               </span>
            </div>
           </div>
        </div>

        <div className="p-4 border-t border-white/5">
            <div className="flex items-center justify-between text-zinc-500 text-xs">
               <span className="flex items-center gap-1"><Command className="w-3 h-3"/> K</span>
               <span>Actions</span>
            </div>
        </div>
      </aside>

      {/* Main Content - Raycast Command Style */}
      <main className="flex-1 flex flex-col bg-[#151517] relative">
        
        {/* Top Bar / Input Area */}
        <div className="h-16 border-b border-white/5 flex items-center px-6 justify-between bg-[#151517]/50 backdrop-blur-md z-20">
           <div className="flex items-center gap-4 text-sm">
              <span className="text-zinc-500">Task</span>
              <span className="text-zinc-600">/</span>
              <span className="text-white font-medium">Media Backup</span>
           </div>
           <div className="flex gap-2">
              {status === BackupStatus.IDLE && (
                <button 
                   onClick={handleScan}
                   className="h-8 px-3 bg-[#19191b] hover:bg-[#202022] border border-white/10 rounded text-white text-xs font-medium transition-all flex items-center gap-2 shadow-sm"
                >
                   <span>Scan</span>
                   <span className="kbd-shortcut">S</span>
                </button>
              )}
              {status === BackupStatus.READY_TO_COPY && (
                <button 
                   onClick={handleBackup}
                   className="h-8 px-3 bg-[#FF6363] hover:bg-[#ff5252] text-white rounded text-xs font-medium transition-all flex items-center gap-2 shadow-[0_0_15px_rgba(255,99,99,0.3)] animate-fade-in"
                >
                   <Play className="w-3 h-3 fill-current" />
                   <span>Start Backup</span>
                   <span className="bg-black/20 border-black/10 text-white/80 kbd-shortcut">⏎</span>
                </button>
              )}
              {isCompleted && (
                 <button 
                   onClick={handleReset}
                   className="h-8 px-3 bg-[#19191b] hover:bg-[#202022] border border-white/10 rounded text-white text-xs font-medium transition-all flex items-center gap-2"
                 >
                    <RefreshCw className="w-3 h-3" />
                    <span>Reset</span>
                    <span className="kbd-shortcut">R</span>
                 </button>
              )}
           </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 md:p-12 max-w-5xl mx-auto w-full">
           
           {/* Input Group */}
           <div className="space-y-4 mb-8 animate-fade-in">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="group">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-2 ml-1">Source Directory</label>
                    <div className="raycast-input rounded-lg flex items-center px-3 py-2.5 gap-3 group-focus-within:shadow-[0_0_0_2px_rgba(255,99,99,0.2)]">
                       <HardDrive className="w-4 h-4 text-zinc-500 group-focus-within:text-[#FF6363] transition-colors" />
                       <input 
                          type="text" 
                          value={config.sourcePath}
                          onChange={(e) => setConfig({...config, sourcePath: e.target.value})}
                          className="bg-transparent border-none outline-none text-sm text-white w-full placeholder-zinc-600 font-medium"
                          placeholder="/Volumes/..."
                       />
                    </div>
                 </div>
                 <div className="group">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-2 ml-1">Destination</label>
                    <div className="raycast-input rounded-lg flex items-center px-3 py-2.5 gap-3 group-focus-within:shadow-[0_0_0_2px_rgba(255,99,99,0.2)]">
                       <Folder className="w-4 h-4 text-zinc-500 group-focus-within:text-[#FF6363] transition-colors" />
                       <input 
                          type="text" 
                          value={config.destPath}
                          onChange={(e) => setConfig({...config, destPath: e.target.value})}
                          className="bg-transparent border-none outline-none text-sm text-white w-full placeholder-zinc-600 font-medium"
                          placeholder="/Backups/..."
                       />
                    </div>
                 </div>
              </div>
           </div>

           {/* Status Cards (Grid) */}
           {(isWorking || isCompleted) && (
              <div className="grid grid-cols-4 gap-4 mb-6 animate-fade-in">
                 <StatCard label="Found" value={stats.totalFiles} />
                 <StatCard label="Copied" value={stats.copied} highlight />
                 <StatCard label="Skipped" value={stats.skipped} />
                 <StatCard label="Errors" value={stats.errors} isError={stats.errors > 0} />
              </div>
           )}

           {/* Progress Area */}
           {isWorking && (
              <div className="mb-6 raycast-card p-6 rounded-lg animate-fade-in">
                 <div className="flex justify-between items-end mb-4">
                    <div className="flex items-center gap-2">
                       {status === BackupStatus.SCANNING ? 
                          <Search className="w-4 h-4 text-[#FF6363] animate-pulse" /> : 
                          <RefreshCw className="w-4 h-4 text-[#FF6363] animate-spin" />
                       }
                       <span className="text-sm font-medium text-white">
                          {status === BackupStatus.SCANNING ? 'Indexing Files...' : 'Transferring Data...'}
                       </span>
                    </div>
                    <span className="text-zinc-500 font-mono text-xs">{stats.processed} / {stats.totalFiles}</span>
                 </div>
                 <ProgressBar 
                    progress={progressPercentage} 
                    active={true}
                 />
              </div>
           )}

           {/* Completion Summary */}
           {isCompleted && (
              <div className="mb-6 grid grid-cols-1 lg:grid-cols-3 gap-4 animate-fade-in">
                 <div className="raycast-card p-5 rounded-lg flex items-center justify-center lg:col-span-1 relative overflow-hidden">
                    <SummaryChart stats={stats} />
                 </div>
                 <div className="raycast-card p-8 rounded-lg lg:col-span-2 flex flex-col items-center justify-center text-center relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#69E299] to-[#FF6363]"></div>
                    <div className="w-12 h-12 bg-[#69E299]/10 rounded-full flex items-center justify-center mb-4">
                       <CheckCircle2 className="w-6 h-6 text-[#69E299]" />
                    </div>
                    <h2 className="text-xl font-semibold text-white mb-1">Backup Successful</h2>
                    <p className="text-zinc-500 mb-6">All files verified and transferred securely.</p>
                    <div className="flex items-center gap-8 text-sm">
                       <div className="text-center">
                          <div className="text-2xl font-bold text-white tabular-nums"><CountUp end={stats.copied} /></div>
                          <div className="text-zinc-500 text-xs font-medium mt-1">New Files</div>
                       </div>
                       <div className="h-8 w-[1px] bg-white/10"></div>
                       <div className="text-center">
                          <div className="text-2xl font-bold text-zinc-400 tabular-nums"><CountUp end={stats.skipped} /></div>
                          <div className="text-zinc-500 text-xs font-medium mt-1">Skipped</div>
                       </div>
                    </div>
                 </div>
              </div>
           )}

           {/* Console */}
           <div className="h-64">
              <ConsoleLog logs={logs} />
           </div>

        </div>

        {/* Footer */}
        <div className="h-8 border-t border-white/5 flex items-center px-4 justify-between bg-[#19191b] text-[10px] text-zinc-600 select-none">
           <div className="flex gap-4">
              <span>Ready</span>
              <span>Safe Mode: Active</span>
           </div>
           <div>SafeMedia v3.0</div>
        </div>
      </main>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: number; highlight?: boolean; isError?: boolean }> = ({ label, value, highlight, isError }) => (
  <div className={`
     raycast-card p-4 rounded-lg flex flex-col justify-between h-20 transition-all
     ${highlight ? 'border-[#FF6363]/30 bg-[#FF6363]/5' : ''}
     ${isError ? 'border-red-500/30 bg-red-900/10' : ''}
  `}>
     <span className={`text-[10px] uppercase tracking-wider font-bold ${isError ? 'text-red-400' : 'text-zinc-500'}`}>{label}</span>
     <span className={`text-2xl font-semibold tabular-nums tracking-tight ${isError ? 'text-red-400' : 'text-white'}`}>
        <CountUp end={value} duration={800} />
     </span>
  </div>
);

export default App;