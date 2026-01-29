import { useState, useEffect, useRef, useMemo } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { 
  Camera, 
  HardDrive, 
  Play, 
  Pause, 
  Square, 
  Activity,
  CheckCircle2,
  AlertCircle,
  Clock,
  Zap,
  FolderOpen, 
  ShieldCheck, 
  Terminal, 
  Cpu, 
  Database, 
  Search, 
  Settings2, 
  Info, 
  Layers, 
  FileCode
} from "lucide-react";
import { LANG } from "./lang";
import "./App.css";

interface ProgressUpdate {
  file_name: string;
  percent: number;
  current: number;
  total: number;
  speed: number;
  status: string;
}

interface Stats {
  found: number;
  copied: number;
  skipped: number;
  errors: number;
}

interface SystemStats {
  cpu: number;
  ram: number;
}

function App() {
  const [lang, setLang] = useState<"en" | "cn">("cn");
  const t = LANG[lang];

  const [source, setSource] = useState(() => localStorage.getItem("sony_backup_source") || "");
  const [detectedSources, setDetectedSources] = useState<string[]>([]);
  const [dest, setDest] = useState(() => localStorage.getItem("sony_backup_dest") || "");
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  
  const [stats, setStats] = useState<Stats>({ found: 0, copied: 0, skipped: 0, errors: 0 });
  const [progress, setProgress] = useState<ProgressUpdate | null>(null);
  const [logs, setLogs] = useState<{ message: string; type: "info" | "success" | "error" | "warn" }[]>([]);
  const [systemStats, setSystemStats] = useState<SystemStats>({ cpu: 0, ram: 0 });

  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem("sony_backup_source", source);
  }, [source]);

  useEffect(() => {
    localStorage.setItem("sony_backup_dest", dest);
  }, [dest]);

  useEffect(() => {
    const unlistenSD = listen<string[]>("sd-cards-update", (event) => {
      const cards = event.payload;
      setDetectedSources(cards);
      
      if (cards.length > 0) {
        // Smart Detection Logic:
        // 1. If currently selected source is NOT in the new list, pick the first one.
        // 2. If source is empty, pick the first one.
        // 3. If source is already one of the detected cards, keep it (prevent annoying switching).
        // 4. If multiple cards, user can manually switch, but we default to first if current is invalid.
        
        setSource((currentSource) => {
           if (!currentSource || !cards.includes(currentSource)) {
             addLog(`${t.ready}: ${cards[0]}`, "info");
             return cards[0];
           }
           return currentSource;
        });
      } else {
         // Optional: Clear source if it was an SD card? 
         // For now, let's keep the path even if disconnected, to show "disconnected" state if we wanted, 
         // but strict "smart" behavior usually implies clearing invalid state.
         // However, user might have manually selected a folder that isn't an SD card.
         // So we ONLY clear if the current source WAS one of the previously detected cards.
         // To simplify: we don't clear automatically to avoid annoying the user if they manually picked a folder.
      }
    });

    const unlistenProgress = listen<ProgressUpdate>("backup-progress", (event) => {
      setProgress(event.payload);
    });

    const unlistenStats = listen<Stats>("backup-stats", (event) => {
      setStats(event.payload);
    });

    const unlistenError = listen<string>("backup-error", (event) => {
      addLog(event.payload, "error");
    });

    const unlistenFinish = listen<void>("backup-finished", () => {
      setIsRunning(false);
      addLog(t.complete, "success");
    });

    const interval = setInterval(async () => {
      try {
        const s = await invoke<SystemStats>("get_system_stats");
        setSystemStats(s);
      } catch (e) {
        console.error(e);
      }
    }, 2000);

    return () => {
      unlistenSD.then(u => u());
      unlistenProgress.then(u => u());
      unlistenStats.then(u => u());
      unlistenError.then(u => u());
      unlistenFinish.then(u => u());
      clearInterval(interval);
    };
  }, [lang, t.complete, t.ready]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = (message: string, type: "info" | "success" | "error" | "warn" = "info") => {
    setLogs(prev => [...prev.slice(-99), { message, type }]);
  };

  const selectSource = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (selected) setSource(selected as string);
  };

  const selectDest = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (selected) setDest(selected as string);
  };

  const startBackup = async () => {
    if (!source || !dest) return;
    setIsRunning(true);
    setIsPaused(false);
    setLogs([]);
    addLog(`${t.scanning} ${source}...`, "info");
    try {
      await invoke("start_backup", { source, dest, enableChecksum: true });
    } catch (e) {
      addLog(String(e), "error");
      setIsRunning(false);
    }
  };

  const togglePause = async () => {
    if (isPaused) {
      await invoke("resume_backup");
      setIsPaused(false);
      addLog(t.resume, "info");
    } else {
      await invoke("pause_backup");
      setIsPaused(true);
      addLog(t.pause, "warn");
    }
  };

  const stopBackup = async () => {
    await invoke("stop_backup");
    setIsRunning(false);
    setIsPaused(false);
    addLog(t.stop, "warn");
  };

  const getFriendlyName = (path: string) => {
    if (!path) return "";
    // macOS / Linux volume convention
    if (path.startsWith("/Volumes/")) return path.replace("/Volumes/", "");
    if (path.startsWith("/run/media/")) return path.split("/").pop() || path;
    // Windows drive convention (e.g. D:\)
    if (path.match(/^[A-Z]:\\/)) {
      return `Drive ${path.substring(0, 1)}`;
    }
    // Fallback to last path segment
    const parts = path.split(/[/\\]/).filter(p => p);
    return parts.length > 0 ? parts[parts.length - 1] : path;
  };

  const CircularProgress = ({ percent, size = 160, strokeWidth = 12 }: { percent: number, size?: number, strokeWidth?: number }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percent / 100) * circumference;

    return (
      <div className="relative flex items-center justify-center group" style={{ width: size, height: size }}>
        {/* Outer Glow */}
        <div className={`absolute inset-0 bg-brand/20 blur-3xl rounded-full transition-opacity duration-1000 ${percent > 0 ? 'opacity-50' : 'opacity-0'}`}></div>
        
        <svg className="transform -rotate-90 w-full h-full relative z-10 drop-shadow-2xl">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className="text-white/5"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="text-brand transition-all duration-500 ease-out shadow-[0_0_20px_rgba(255,107,53,0.5)]"
          />
        </svg>
        <div className="absolute flex flex-col items-center z-20">
          <span className="text-5xl font-lcd font-black text-brand drop-shadow-md">{Math.round(percent)}</span>
          <span className="text-xs font-bold text-brand/50 uppercase tracking-widest">%</span>
        </div>
      </div>
    );
  };

  const segments = useMemo(() => {
    const total = 60;
    const activeCount = Math.floor(((progress?.percent || 0) / 100) * total);
    return Array.from({ length: total }).map((_, i) => i < activeCount);
  }, [progress?.percent]);

  return (
    <div className="h-screen w-screen flex flex-col p-5 bg-bg text-gray-100 overflow-hidden camera-gradient selection:bg-brand selection:text-white tech-grid">
      {/* Upper Status Bar - High Precision Instrument Feel */}
      <nav className="flex items-center justify-between px-8 py-5 glass rounded-[2.5rem] mb-5 border-white/5 shadow-2xl shrink-0 shimmer">
        <div className="flex items-center gap-6">
          <div className="relative group">
            <div className="bg-gradient-to-br from-brand to-brand-dark w-14 h-14 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(255,107,53,0.4)] border border-white/20 transition-transform group-hover:scale-105 duration-500">
              <Camera className="text-white" size={30} strokeWidth={2.5} />
            </div>
            <div className={`absolute -top-1 -right-1 w-5 h-5 rounded-full border-4 border-surface shadow-lg ${isRunning ? 'bg-brand animate-ping' : 'bg-green-500'}`}></div>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter leading-none mb-1.5 flex items-center gap-2">
              <span className="text-brand">SYNC</span>
              <span className="text-white/90">VISION</span>
              <span className="font-bold text-brand italic px-2 py-0.5 bg-brand/10 border border-brand/20 rounded-lg text-xs leading-none tracking-widest ml-1 shadow-[0_0_10px_rgba(255,107,53,0.2)]">OFFLOAD</span>
            </h1>
            <div className="flex items-center gap-3 text-[10px] font-bold text-white/40 uppercase tracking-[0.25em] leading-none">
              <ShieldCheck size={11} className="text-brand brand-glow" />
              <span>{t.verified}</span>
              <span className="w-1 h-1 bg-white/20 rounded-full"></span>
              <span className="text-white/60 font-mono tracking-normal">{t.engine} V2.3.0</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-10">
          <div className="flex gap-8 border-r border-white/10 pr-10">
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-black text-white/30 uppercase tracking-widest mb-1.5 flex items-center gap-2">
                <Cpu size={12} className="text-brand-dark" /> {t.cpuUsage}
              </span>
              <div className="flex items-baseline gap-1 bg-white/5 px-3 py-1 rounded-xl border border-white/5">
                <span className="text-xl font-lcd font-black leading-none text-brand-dark tabular-nums">{systemStats.cpu.toFixed(0).padStart(2, '0')}</span>
                <span className="text-[10px] font-bold text-white/20">%</span>
              </div>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-black text-white/30 uppercase tracking-widest mb-1.5 flex items-center gap-2">
                <Database size={12} className="text-blue-500" /> {t.ramUsage}
              </span>
              <div className="flex items-baseline gap-1 bg-white/5 px-3 py-1 rounded-xl border border-white/5">
                <span className="text-xl font-lcd font-black leading-none text-blue-400 tabular-nums">{systemStats.ram.toFixed(0).padStart(2, '0')}</span>
                <span className="text-[10px] font-bold text-white/20">%</span>
              </div>
            </div>
          </div>

          <button 
            onClick={() => setLang(lang === "en" ? "cn" : "en")}
            className="group relative px-5 py-2.5 rounded-2xl bg-white/5 hover:bg-brand/10 hover:border-brand/30 flex items-center justify-center transition-all duration-300 border border-white/10 shadow-lg"
          >
            <span className="text-xs font-black text-white/60 group-hover:text-brand transition-colors uppercase tracking-[0.2em]">{t.langSwitch}</span>
          </button>
        </div>
      </nav>

      {/* Primary Workspace */}
      <main className="flex-1 grid grid-cols-12 gap-5 overflow-hidden mb-2">
        {/* Hardware Control Section */}
        <div className="col-span-4 flex flex-col gap-5 overflow-hidden">
          {/* Mission Control Panel */}
          <section className="hardware-card rounded-[2.5rem] p-7 flex flex-col gap-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand/40 to-transparent"></div>
            
            <div className="space-y-5">
              <div className="space-y-3 group">
                <div className="flex justify-between items-center px-1">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-4 bg-brand rounded-full"></div>
                    <label className="text-[11px] font-black text-white/60 uppercase tracking-[0.2em]">{t.source}</label>
                  </div>
                  {source && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand/10 border border-brand/20">
                      <div className={`w-1.5 h-1.5 rounded-full ${detectedSources.includes(source) ? "bg-brand animate-pulse" : "bg-gray-500"}`}></div>
                      <span className="text-[9px] font-black font-mono text-brand uppercase tracking-widest">
                        {detectedSources.includes(source) ? t.ready : "MANUAL"}
                      </span>
                    </div>
                  )}
                </div>
                <div className="relative group">
                  <div className={`absolute inset-0 bg-brand/5 rounded-2xl blur-md opacity-0 group-hover:opacity-100 transition-opacity ${detectedSources.length > 1 ? "bg-brand/20" : ""}`}></div>
                  
                  {detectedSources.length > 1 ? (
                    /* Dropdown for multiple cards */
                    <div className="relative w-full">
                       <select 
                         value={source} 
                         onChange={(e) => setSource(e.target.value)}
                         className="appearance-none w-full bg-black/50 border border-brand/40 rounded-2xl py-3 pl-4 pr-16 text-sm font-bold outline-none focus:border-brand/80 transition-all shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)] text-white cursor-pointer"
                       >
                         {detectedSources.map(s => (
                           <option key={s} value={s}>{getFriendlyName(s)} ({s})</option>
                         ))}
                         {!detectedSources.includes(source) && source && <option value={source}>{getFriendlyName(source)} (Manual)</option>}
                       </select>
                       <div className="absolute right-14 top-1/2 -translate-y-1/2 pointer-events-none text-brand animate-pulse">
                         <Layers size={16} />
                       </div>
                    </div>
                  ) : (
                    /* Standard Input */
                    <div className="relative w-full bg-black/50 border border-white/10 rounded-2xl py-3 pl-4 pr-16 text-sm font-bold outline-none focus-within:border-brand/50 transition-all shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]">
                      <div className="flex flex-col">
                         <span className={`text-sm ${source ? 'text-white' : 'text-white/30'}`}>{source ? getFriendlyName(source) : t.sourcePlaceholder}</span>
                         {source && <span className="text-[10px] text-white/30 font-mono truncate">{source}</span>}
                      </div>
                    </div>
                  )}

                  <button 
                    onClick={selectSource}
                    disabled={isRunning}
                    className="absolute right-2 top-2 p-3 bg-white/5 rounded-xl hover:bg-brand hover:text-white text-white/40 disabled:opacity-20 transition-all btn-machined"
                  >
                    <FolderOpen size={20} strokeWidth={2.5} />
                  </button>
                </div>
              </div>

              <div className="space-y-3 group">
                <div className="flex justify-between items-center px-1">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-4 bg-blue-500 rounded-full"></div>
                    <label className="text-[11px] font-black text-white/60 uppercase tracking-[0.2em]">{t.dest}</label>
                  </div>
                  {dest && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20">
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                      <span className="text-[9px] font-black font-mono text-blue-400 uppercase tracking-widest">{t.mounted}</span>
                    </div>
                  )}
                </div>
                <div className="relative group">
                  <div className="absolute inset-0 bg-blue-500/5 rounded-2xl blur-md opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="relative w-full bg-black/50 border border-white/10 rounded-2xl py-3 pl-4 pr-16 text-sm font-bold outline-none focus-within:border-blue-500/50 transition-all shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]">
                    <div className="flex flex-col">
                       <span className={`text-sm ${dest ? 'text-white' : 'text-white/30'}`}>{dest ? getFriendlyName(dest) : t.destPlaceholder}</span>
                       {dest && <span className="text-[10px] text-white/30 font-mono truncate">{dest}</span>}
                    </div>
                  </div>
                  <button 
                    onClick={selectDest}
                    disabled={isRunning}
                    className="absolute right-2 top-2 p-3 bg-white/5 rounded-xl hover:bg-blue-500 hover:text-white text-white/40 disabled:opacity-20 transition-all btn-machined"
                  >
                    <HardDrive size={20} strokeWidth={2.5} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-4 pt-3">
              {!isRunning ? (
                <button 
                  onClick={startBackup}
                  disabled={!source || !dest}
                  className="flex-1 bg-gradient-to-br from-brand to-brand-dark disabled:grayscale disabled:opacity-30 text-white font-black py-5 rounded-[1.5rem] shadow-[0_20px_40px_-15px_rgba(255,107,53,0.4)] transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-4 uppercase tracking-widest text-sm border-t border-white/20 group relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white/20 skew-x-12 -translate-x-full group-hover:animate-[shimmer-fx_1s_infinite]"></div>
                  <Play size={24} fill="currentColor" />
                  {t.start}
                </button>
              ) : (
                <>
                  <button 
                    onClick={togglePause}
                    className="flex-1 btn-machined text-white font-black py-5 rounded-[1.5rem] transition-all flex items-center justify-center gap-4 active:scale-95"
                  >
                    {isPaused ? <Play size={22} fill="currentColor" className="text-brand" /> : <Pause size={22} fill="currentColor" className="text-yellow-500" />}
                    <span className="uppercase tracking-widest text-sm">{isPaused ? t.resume : t.pause}</span>
                  </button>
                  <button 
                    onClick={stopBackup}
                    className="w-20 btn-machined text-red-500 py-5 rounded-[1.5rem] transition-all flex items-center justify-center border-red-500/20 active:scale-95"
                  >
                    <Square size={22} fill="currentColor" />
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Telemetry Grid */}
          <section className="grid grid-cols-2 gap-4 flex-1">
            <div className="glass-panel rounded-[2rem] p-6 flex flex-col justify-between group hover:border-brand/30 transition-all duration-500 hover:translate-y--1">
              <div className="flex justify-between items-start">
                <div className="p-3 rounded-2xl bg-brand/10 text-brand"><Zap size={22} strokeWidth={2.5} /></div>
                <div className="w-8 h-1 bg-white/10 rounded-full mt-3"></div>
              </div>
              <div>
                <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{t.found}</p>
                <p className="text-3xl font-lcd font-black tabular-nums leading-none">{stats.found.toString().padStart(2, '0')}</p>
              </div>
            </div>
            <div className="glass-panel rounded-[2rem] p-6 flex flex-col justify-between group hover:border-green-500/30 transition-all duration-500 hover:translate-y--1">
              <div className="flex justify-between items-start">
                <div className={`p-3 rounded-2xl ${stats.copied > 0 ? "bg-green-500/20 text-green-400" : "bg-white/5 text-white/20"} transition-colors`}><CheckCircle2 size={22} strokeWidth={2.5} /></div>
                <div className="w-8 h-1 bg-white/10 rounded-full mt-3"></div>
              </div>
              <div>
                <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{t.copied}</p>
                <p className={`text-3xl font-lcd font-black tabular-nums leading-none ${stats.copied > 0 ? "text-green-400" : "text-white/20"} transition-colors`}>{stats.copied.toString().padStart(2, '0')}</p>
              </div>
            </div>
            <div className="glass-panel rounded-[2rem] p-6 flex flex-col justify-between group hover:border-yellow-500/30 transition-all duration-500 hover:translate-y--1">
              <div className="flex justify-between items-start">
                <div className={`p-3 rounded-2xl ${stats.skipped > 0 ? "bg-yellow-500/20 text-yellow-400" : "bg-white/5 text-white/20"} transition-colors`}><Clock size={22} strokeWidth={2.5} /></div>
                <div className="w-8 h-1 bg-white/10 rounded-full mt-3"></div>
              </div>
              <div>
                <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{t.skipped}</p>
                <p className={`text-3xl font-lcd font-black tabular-nums leading-none ${stats.skipped > 0 ? "text-yellow-400" : "text-white/20"} transition-colors`}>{stats.skipped.toString().padStart(2, '0')}</p>
              </div>
            </div>
            <div className="glass-panel rounded-[2rem] p-6 flex flex-col justify-between group hover:border-red-500/30 transition-all duration-500 hover:translate-y--1">
              <div className="flex justify-between items-start">
                <div className={`p-3 rounded-2xl ${stats.errors > 0 ? "bg-red-500/20 text-red-500 animate-pulse" : "bg-white/5 text-white/20"} transition-colors`}><AlertCircle size={22} strokeWidth={2.5} /></div>
                <div className="w-8 h-1 bg-white/10 rounded-full mt-3"></div>
              </div>
              <div>
                <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{t.errors}</p>
                <p className={`text-3xl font-lcd font-black tabular-nums leading-none ${stats.errors > 0 ? "text-red-400" : "text-white/20"} transition-colors`}>{stats.errors.toString().padStart(2, '0')}</p>
              </div>
            </div>
          </section>
        </div>

        {/* Live Dashboard Section */}
        <div className="col-span-8 flex flex-col gap-5 overflow-hidden">
          {/* Main Instrument Cluster */}
          <section className="hardware-card rounded-[2.5rem] p-10 relative overflow-hidden flex flex-col justify-between shadow-2xl h-[42%] shrink-0">
             <div className="absolute top-0 right-0 p-8 opacity-[0.02] pointer-events-none rotate-12 group">
                <Camera size={400} className="group-hover:text-brand transition-colors duration-1000" />
             </div>
             
             {/* Circular Progress (Centered when running) */}
             {isRunning && (
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-0 opacity-100 transition-opacity duration-1000 scale-125">
                   <CircularProgress percent={progress?.percent || 0} size={280} strokeWidth={16} />
                </div>
             )}

             <div className="flex justify-between items-start z-10 relative">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="flex gap-1">
                      <div className={`w-1.5 h-1.5 rounded-full ${isRunning && !isPaused ? "bg-brand animate-pulse" : "bg-gray-700"}`}></div>
                      <div className={`w-1.5 h-1.5 rounded-full ${isRunning && isPaused ? "bg-yellow-500 animate-pulse" : "bg-gray-700"}`}></div>
                      <div className={`w-1.5 h-1.5 rounded-full ${!isRunning ? "bg-green-500" : "bg-gray-700"}`}></div>
                    </div>
                    <h3 className="text-xs font-black uppercase tracking-[0.4em] text-white/30">
                      {isRunning ? (isPaused ? t.pause : t.processing) : t.standby}
                    </h3>
                  </div>
                  
                  <div className="space-y-1">
                    <h2 className="text-4xl font-black tracking-tighter max-w-[600px] truncate leading-tight text-white drop-shadow-lg min-h-[5rem]">
                      {progress?.file_name ? (
                        <div className="flex items-center gap-4">
                          <Activity className="text-brand shrink-0 animate-pulse" size={32} />
                          <span>{progress.file_name}</span>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1">
                           <span className="text-white/30 italic font-medium tracking-normal text-xl">{t.noMedia}</span>
                           {!isRunning && (
                             <span className="text-xs font-bold text-brand/60 uppercase tracking-widest flex items-center gap-2">
                               <Play size={10} fill="currentColor" /> {lang === 'cn' ? "请在左侧选择设备并开始" : "Select Source & Dest to Start"}
                             </span>
                           )}
                        </div>
                      )}
                    </h2>
                    {isRunning && <p className="text-[10px] font-bold text-white/20 uppercase tracking-[0.2em] ml-1">Current Transaction Hash: SHA-256 / xxH64</p>}
                  </div>
                </div>
                
                <div className="text-right flex flex-col items-end gap-3 z-20">
                   <div className="btn-machined rounded-3xl px-8 py-5 shadow-2xl border-white/10 group backdrop-blur-md bg-black/40">
                     <p className="text-5xl font-lcd font-black text-brand tabular-nums leading-none tracking-tighter flex items-baseline gap-2">
                       {progress?.speed.toFixed(1) || "00.0"} 
                       <span className="text-xs font-black opacity-30 tracking-widest">{t.speed}</span>
                     </p>
                   </div>
                   <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-white/5 border border-white/5 backdrop-blur-sm">
                      <Layers size={14} className="text-white/20" />
                      <p className="text-[11px] font-black text-white/50 uppercase tracking-[0.2em]">
                        {progress?.current || 0} <span className="text-brand/40 font-light mx-1">{t.of}</span> {progress?.total || 0} <span className="text-white/30 ml-1">{t.assets}</span>
                      </p>
                   </div>
                </div>
             </div>

             <div className="z-10 relative mt-8">
               <div className="flex justify-between items-end mb-4 px-2">
                  <div className="flex items-center gap-3">
                    <Search size={14} className="text-brand brand-glow" />
                    <span className="text-[11px] font-black text-white/40 uppercase tracking-[0.3em]">{t.transferDepth}</span>
                  </div>
                  <div className="flex items-baseline gap-1 bg-brand/10 px-4 py-1.5 rounded-full border border-brand/20">
                    <span className="text-brand font-lcd font-black text-2xl tabular-nums leading-none">{progress?.percent || 0}</span>
                    <span className="text-xs font-bold text-brand/40">%</span>
                  </div>
               </div>
               
               <div className="w-full bg-black/60 rounded-full h-8 flex items-center px-2 border border-white/5 shadow-[inset_0_4px_12px_rgba(0,0,0,0.8)] overflow-hidden">
                  <div className="flex h-4 w-full">
                    {segments.map((active, i) => (
                      <div key={i} className={`segment ${active ? 'segment-active' : ''}`}></div>
                    ))}
                  </div>
               </div>
             </div>
          </section>

          {/* Data Stream Console */}
          <section className="hardware-card rounded-[2.5rem] flex-1 flex flex-col overflow-hidden relative shadow-inner">
            <div className="px-8 py-6 border-b border-white/5 flex items-center justify-between bg-black/20 backdrop-blur-md z-10">
              <div className="flex items-center gap-4">
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-brand-dark shadow-lg"><FileCode size={16} strokeWidth={2.5} /></div>
                <h3 className="text-[11px] font-black text-white/40 uppercase tracking-[0.4em]">{t.log}</h3>
              </div>
              <div className="flex gap-2">
                <div className="w-3.5 h-3.5 rounded-full bg-red-500/30 border border-red-500/40 shadow-[0_0_10px_rgba(239,68,68,0.1)]"></div>
                <div className="w-3.5 h-3.5 rounded-full bg-yellow-500/30 border border-yellow-500/40 shadow-[0_0_10px_rgba(234,179,8,0.1)]"></div>
                <div className="w-3.5 h-3.5 rounded-full bg-green-500/30 border border-green-500/40 shadow-[0_0_10px_rgba(34,197,94,0.1)]"></div>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8 space-y-4 font-mono text-[11px] bg-black/30 tech-grid">
              {logs.length > 0 ? logs.map((log, i) => (
                <div key={i} className={`flex gap-5 group animate-in slide-in-from-left duration-500 ${
                  log.type === "error" ? "text-red-400 bg-red-500/10 p-5 rounded-3xl border border-red-500/20 shadow-xl" : 
                  log.type === "success" ? "text-green-400 font-bold" : 
                  log.type === "warn" ? "text-yellow-400" : "text-white/50"
                }`}>
                  <div className="flex flex-col items-center shrink-0">
                    <span className="text-[9px] opacity-20 group-hover:opacity-100 transition-opacity select-none italic font-bold leading-none mb-1">
                      {new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                    <div className="w-[1px] h-full bg-white/5 group-last:bg-transparent"></div>
                  </div>
                  <div className="space-y-1">
                    <span className="font-bold tracking-tight break-all leading-relaxed drop-shadow-sm block">{log.message}</span>
                    {log.type === 'success' && <div className="h-1 w-12 bg-green-500/40 rounded-full"></div>}
                  </div>
                </div>
              )) : (
                <div className="h-full flex flex-col items-center justify-center gap-6 opacity-10 select-none grayscale">
                  <Terminal size={80} strokeWidth={1} />
                  <p className="text-xs uppercase tracking-[0.5em] font-black italic">{t.waitingTelemetry}</p>
                </div>
              )}
              <div ref={logEndRef} />
            </div>
            
            {/* Subtle Overlay Scanline Effect */}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/[0.01] via-transparent to-black/20"></div>
          </section>
        </div>
      </main>
      
      {/* Precision Engineering Footer */}
      <footer className="h-14 flex items-center justify-between px-10 glass rounded-[1.75rem] border-white/5 shadow-2xl shrink-0">
        <div className="flex items-center gap-10 text-[10px] font-black tracking-[0.3em] text-white/30 uppercase">
          <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-white/5 border border-white/5">
            <div className={`w-2 h-2 rounded-full ${isRunning ? "bg-brand shadow-[0_0_12px_#ff6b35] animate-pulse" : "bg-gray-600"}`}></div>
            <span>{t.system}: <span className={isRunning ? "text-brand" : "text-white/60"}>{isRunning ? t.busy : t.idle}</span></span>
          </div>
          <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-white/5 border border-white/5">
             <Settings2 size={12} className="text-brand" />
             <span>{t.threads}: <span className="text-white/60">{t.autoTuned}</span></span>
          </div>
          <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-white/5 border border-white/5">
             <Info size={12} className="text-blue-500" />
             <span>{t.buf}: <span className="text-white/60 text-mono tracking-normal">8.0MB</span></span>
          </div>
        </div>
        
        <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.1em] text-white/20 italic">
          <span>{t.designedBy}</span>
          <div className="w-1 h-1 bg-white/10 rounded-full mx-2"></div>
          <span>{t.builtWith}</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
