import React from 'react';

interface ProgressBarProps {
  progress: number;
  label?: string;
  colorClass?: string;
  active?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ 
  progress, 
  label, 
  colorClass = "bg-[#FF6363]", // Raycast Red
  active = false
}) => {
  const clampedProgress = Math.min(100, Math.max(0, progress));

  return (
    <div className="w-full group">
      {label && (
        <div className="flex justify-between mb-2 items-center">
          <span className="text-[11px] font-medium text-zinc-400">{label}</span>
          <span className="text-[11px] font-mono font-medium text-zinc-300">{clampedProgress.toFixed(1)}%</span>
        </div>
      )}
      
      {/* Raycast Style: Very slim, pill shaped */}
      <div className="w-full bg-white/5 rounded-full h-1.5 overflow-hidden relative">
        
        <div 
          className={`h-full rounded-full relative overflow-hidden transition-all duration-300 ease-linear ${colorClass}`} 
          style={{ width: `${clampedProgress}%` }}
        >
          {/* Subtle Glow inside the bar */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent"></div>
          
          {/* Shimmer */}
          {active && (
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"></div>
          )}
        </div>
      </div>
    </div>
  );
};