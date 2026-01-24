import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';
import { Terminal, Info, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

interface ConsoleLogProps {
  logs: LogEntry[];
}

export const ConsoleLog: React.FC<ConsoleLogProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [logs]);

  const getIcon = (type: LogEntry['type']) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-3 h-3 text-[#69E299] mt-[2px]" />; // Raycast Green
      case 'warning': return <AlertTriangle className="w-3 h-3 text-[#FFB356] mt-[2px]" />; // Raycast Orange
      case 'error': return <XCircle className="w-3 h-3 text-[#FF6363] mt-[2px]" />; // Raycast Red
      default: return <Info className="w-3 h-3 text-zinc-500 mt-[2px]" />;
    }
  };

  return (
    <div className="raycast-card rounded-lg overflow-hidden flex flex-col h-full">
      <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between bg-[#19191b]">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-zinc-400" />
          <span className="text-[12px] font-medium text-zinc-300">Activity Log</span>
        </div>
        <div className="flex gap-1">
           <span className="w-2 h-2 rounded-full bg-white/10"></span>
           <span className="w-2 h-2 rounded-full bg-white/10"></span>
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 p-3 overflow-y-auto font-mono text-[11px] space-y-1 bg-[#121212]"
      >
        {logs.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-zinc-600 gap-2">
            <span className="text-[11px]">Waiting for process to start...</span>
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="flex gap-3 items-start animate-fade-in hover:bg-white/5 p-1 rounded-sm transition-colors">
              <span className="text-zinc-600 flex-shrink-0 select-none w-14 text-right">
                {log.timestamp.split(' ')[0]}
              </span>
              <div className="flex gap-2 items-start leading-relaxed">
                {getIcon(log.type)}
                <span className={`${
                  log.type === 'error' ? 'text-[#FF6363]' : 
                  log.type === 'success' ? 'text-[#69E299]' : 
                  log.type === 'warning' ? 'text-[#FFB356]' : 
                  'text-zinc-400'
                } break-all`}>
                  {log.message}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};