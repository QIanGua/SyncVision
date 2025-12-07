import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { BackupStats } from '../types';

interface SummaryChartProps {
  stats: BackupStats;
}

export const SummaryChart: React.FC<SummaryChartProps> = ({ stats }) => {
  const data = [
    { name: 'Copied', value: stats.copied, color: '#69E299' }, // Raycast Green
    { name: 'Skipped', value: stats.skipped, color: '#FFB356' }, // Raycast Orange
    { name: 'Errors', value: stats.errors, color: '#FF6363' }, // Raycast Red
  ].filter(d => d.value > 0);

  if (data.length === 0) {
      return <div className="flex items-center justify-center h-64 text-zinc-600 font-medium text-xs">No data available</div>;
  }

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={80}
            paddingAngle={5}
            dataKey="value"
            stroke="none"
            cornerRadius={4}
          >
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={entry.color} 
              />
            ))}
          </Pie>
          <Tooltip 
            contentStyle={{ 
              backgroundColor: '#19191b', 
              borderColor: 'rgba(255,255,255,0.1)', 
              borderRadius: '6px', 
              color: '#EDEDED',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
              fontSize: '12px',
              padding: '8px 12px'
            }}
            itemStyle={{ color: '#EDEDED' }}
            cursor={false}
          />
          <Legend 
            verticalAlign="bottom" 
            height={36} 
            iconType="circle"
            iconSize={6}
            wrapperStyle={{ opacity: 0.6, fontSize: '11px', fontFamily: 'Inter, sans-serif' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};