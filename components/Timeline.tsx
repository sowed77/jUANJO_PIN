import React from 'react';
import { TimeEntry } from '../types';
import { formatTime, formatDuration, getTodayDateString } from '../utils';
import { Play, Pencil } from 'lucide-react';

interface TimelineProps {
  entries: TimeEntry[];
  onResume: (code: string) => void;
  onEdit: (entry: TimeEntry) => void;
}

const Timeline: React.FC<TimelineProps> = ({ entries, onResume, onEdit }) => {
  // Group entries by date (though typically we show 'today' in the tracker view)
  // We will reverse the array to show newest first
  const sortedEntries = [...entries].sort((a, b) => b.startTime - a.startTime);
  const today = getTodayDateString(); // Use consistent date utility
  const todaysEntries = sortedEntries.filter(e => e.date === today);

  return (
    <div className="flex-1 overflow-y-auto pr-2">
      <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4 sticky top-0 bg-slate-50 py-2 z-10">
        Actividad de Hoy
      </h3>
      
      {todaysEntries.length === 0 ? (
        <div className="text-center py-10 text-slate-400">
          <p className="text-sm">No has registrado actividad hoy.</p>
          <p className="text-xs mt-1">Introduce un código arriba para empezar.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {todaysEntries.map((entry) => {
            const isActive = entry.endTime === null;
            const duration = isActive 
              ? Date.now() - entry.startTime 
              : (entry.endTime! - entry.startTime);

            return (
              <div 
                key={entry.id} 
                className={`group relative flex items-center p-4 bg-white rounded-lg border shadow-sm transition-all hover:shadow-md ${isActive ? 'border-blue-400 ring-1 ring-blue-100' : 'border-slate-200'}`}
              >
                <div className={`w-2 h-10 rounded-full mr-4 ${isActive ? 'bg-blue-500 animate-pulse' : 'bg-slate-300'}`}></div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-1">
                    <h4 className="text-lg font-bold text-slate-800 truncate pr-2">{entry.projectCode}</h4>
                    <span className={`text-xs font-mono font-medium ${isActive ? 'text-blue-600' : 'text-slate-500'}`}>
                      {formatDuration(duration)}
                    </span>
                  </div>
                  <div className="flex items-center text-xs text-slate-500 gap-2">
                    <span>{formatTime(entry.startTime)}</span>
                    <span>→</span>
                    <span>{isActive ? 'En curso...' : formatTime(entry.endTime!)}</span>
                  </div>
                  {entry.comment && (
                    <p className="mt-2 text-xs text-slate-600 italic line-clamp-2 bg-slate-50 p-1.5 rounded border border-slate-100">
                      {entry.comment}
                    </p>
                  )}
                </div>

                <div className="ml-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!isActive && (
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onResume(entry.projectCode);
                        }}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                        title="Retomar este trabajo"
                      >
                        <Play size={16} fill="currentColor" />
                      </button>
                    )}
                    
                    <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(entry);
                        }}
                        className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
                        title="Editar registro"
                    >
                        <Pencil size={16} />
                    </button>
                </div>
                
                {isActive && (
                   <div className="ml-3 text-blue-500 group-hover:hidden">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-ping" />
                   </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Timeline;