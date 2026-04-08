import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Play, 
  Square, 
  History, 
  LayoutDashboard, 
  ArrowRight, 
  Zap,
  Coffee,
  LogOut,
  Settings,
  Stethoscope,
  Utensils
} from 'lucide-react';
import { TimeEntry, ViewMode } from './types';
import { generateId, formatDuration, exportToCSV, getTodayDateString, downloadBackup } from './utils';
import { loadEntries, saveEntries, saveDirectoryHandle, getDirectoryHandle } from './services/storageService';
import { INITIAL_SUGGESTIONS } from './constants';
import Timeline from './components/Timeline';
import StatsView from './components/StatsView';
import SearchView from './components/SearchView';
import SettingsDialog from './components/SettingsDialog';
import EditEntryDialog from './components/EditEntryDialog';

const App: React.FC = () => {
  // State
  // Lazy initialize entries to avoid overriding with empty array on mount
  const [entries, setEntries] = useState<TimeEntry[]>(() => loadEntries());
  const [inputCode, setInputCode] = useState('');
  const [inputComment, setInputComment] = useState('');
  const [view, setView] = useState<ViewMode>('tracker');
  const [now, setNow] = useState(Date.now());
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  // Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [dirHandle, setDirHandle] = useState<any>(null);

  // Edit State
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);

  // Refs
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize suggestions and handles on mount
  useEffect(() => {
    // Extract unique project codes for suggestions based on loaded entries
    const uniqueCodes = Array.from(new Set(entries.map(e => e.projectCode)));
    setSuggestions(uniqueCodes.length > 0 ? uniqueCodes : INITIAL_SUGGESTIONS);

    // Load Directory Handle from IndexedDB
    getDirectoryHandle().then(handle => {
      if (handle) {
        setDirHandle(handle);
      }
    }).catch(err => console.log("No directory handle or error loading:", err));

  }, []); // Empty dependency array OK here as we used lazy init for entries

  // Persist data when entries change
  useEffect(() => {
    saveEntries(entries);
    
    // Update suggestions dynamically
    const uniqueCodes = Array.from(new Set(entries.map(e => e.projectCode)));
    if (uniqueCodes.length > 0) {
       setSuggestions(prev => Array.from(new Set([...prev, ...uniqueCodes])).slice(0, 20)); 
    }
  }, [entries]);

  // Ticker for the active timer
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Derived State
  const activeEntry = entries.find(e => e.endTime === null);
  const recentProjects = Array.from(new Set(entries.map(e => e.projectCode))).slice(0, 5);

  // Day Duration Calculation
  const todayStr = getTodayDateString();
  const todaysEntries = entries.filter(e => e.date === todayStr);
  
  // Find the absolute start time of the day (first activity)
  const dayStartTime = React.useMemo(() => {
    if (todaysEntries.length === 0) return null;
    return todaysEntries.reduce((min, e) => e.startTime < min ? e.startTime : min, todaysEntries[0].startTime);
  }, [todaysEntries]);

  // Calculate Day Duration (Total Elapsed - Breaks)
  const dayDuration = React.useMemo(() => {
    if (!dayStartTime) return 0;
    
    // 1. Total gross time since first punch in
    const grossDuration = now - dayStartTime;

    // 2. Calculate total break time
    const breakDuration = todaysEntries
      .filter(e => e.projectCode === 'DESCANSO')
      .reduce((total, e) => {
        const end = e.endTime ? e.endTime : now;
        return total + (end - e.startTime);
      }, 0);

    // 3. Effective work time
    return Math.max(0, grossDuration - breakDuration);
  }, [dayStartTime, now, todaysEntries]);

  // Handlers
  // Helper to get entries with the active one stopped at a specific time
  const getStoppedEntries = useCallback((currentEntries: TimeEntry[], stopTime: number) => {
    return currentEntries.map(e => {
      if (e.endTime === null) {
        return { ...e, endTime: stopTime };
      }
      return e;
    });
  }, []);

  const stopActiveEntry = useCallback(() => {
    if (!activeEntry) return;

    const stopTime = Date.now();
    setEntries(prev => getStoppedEntries(prev, stopTime));
  }, [activeEntry, getStoppedEntries]);

  const startNewEntry = useCallback((code: string, comment?: string) => {
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode) return;

    const startTime = Date.now();

    setEntries(prev => {
        // Stop current if exists within the state update to ensure consistency
        const stoppedPrev = prev.map(e => e.endTime === null ? { ...e, endTime: startTime } : e);
        
        const newEntry: TimeEntry = {
          id: generateId(),
          projectCode: trimmedCode,
          comment: comment?.trim() || '',
          startTime: startTime,
          endTime: null,
          date: getTodayDateString(), // Use robust utility YYYY-MM-DD
        };
        
        return [...stoppedPrev, newEntry];
    });
    
    setInputCode('');
    setInputComment('');
    setShowSuggestions(false);
  }, []);

  const handleStopButton = () => {
    stopActiveEntry();
    setInputCode('');
  };

  const handleEndDay = async () => {
    if (window.confirm('¿Finalizar jornada? Se detendrá el contador y se guardará el informe.')) {
      const stopTime = Date.now();
      
      // 1. Calculate the new state immediately
      let updatedEntries = entries;
      if (activeEntry) {
        updatedEntries = getStoppedEntries(entries, stopTime);
        setEntries(updatedEntries); // Update React state
      }

      // 2. Prepare data for export using the updated list
      const todayStr = getTodayDateString();
      const todaysEntries = updatedEntries.filter(e => e.date === todayStr);
      
      if (todaysEntries.length === 0) {
        alert("No hay actividad registrada hoy para exportar.");
        return;
      }

      // 3. Export
      try {
        // Try to verify permission first if we have a handle
        if (dirHandle) {
           // @ts-ignore - File System Access API types might be missing
           const permission = await (dirHandle as any).queryPermission({ mode: 'readwrite' });
           if (permission !== 'granted') {
              // @ts-ignore
              const request = await (dirHandle as any).requestPermission({ mode: 'readwrite' });
              if (request !== 'granted') {
                alert("Permiso denegado. Se descargará en la carpeta por defecto.");
              }
           }
        }

        const success = await exportToCSV(todaysEntries, `Parte_Horas_${todayStr}`, dirHandle);
        
        if (success) {
          alert("Jornada finalizada. Informe guardado correctamente en la carpeta configurada.");
        } else {
          // Fallback occurred
          setTimeout(() => alert("Jornada finalizada y reporte descargado."), 100);
        }

      } catch (e) {
        console.error("Error exporting", e);
        alert("Error al exportar los datos.");
      }
    }
  };

  const handleSelectFolder = async () => {
    try {
      // @ts-ignore - showDirectoryPicker is not standard yet in all TS configs
      if ('showDirectoryPicker' in window) {
        // @ts-ignore - Cast to any to avoid TS error
        const handle = await (window as any).showDirectoryPicker();
        if (handle) {
            setDirHandle(handle);
            await saveDirectoryHandle(handle);
        }
      } else {
          alert("Tu navegador no soporta la selección de carpetas (File System API). Usa Chrome, Edge o Opera.");
      }
    } catch (err) {
      console.error("Directory picker cancelled or failed", err);
    }
  };

  const handleExportBackup = () => {
    downloadBackup(entries);
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = e.target?.result as string;
        const importedEntries = JSON.parse(json);
        
        // Basic validation
        if (Array.isArray(importedEntries)) {
           if (window.confirm(`Se han encontrado ${importedEntries.length} registros. ¿Quieres reemplazar los datos actuales?`)) {
             setEntries(importedEntries);
             saveEntries(importedEntries);
             alert("Datos restaurados correctamente.");
             setIsSettingsOpen(false);
           }
        } else {
          alert("El archivo no tiene un formato válido.");
        }
      } catch (err) {
        console.error("Failed to parse backup", err);
        alert("Error al leer el archivo de copia de seguridad.");
      }
    };
    reader.readAsText(file);
  };

  const handleSaveEntry = (updatedEntry: TimeEntry) => {
      setEntries(prev => {
        // 1. Create a shallow copy and sort by start time to find neighbors correctly
        const sorted = [...prev].sort((a, b) => a.startTime - b.startTime);
        
        // 2. Find index of the entry being updated
        const index = sorted.findIndex(e => e.id === updatedEntry.id);
        
        if (index === -1) return prev; 

        const newEntries = [...sorted];
        
        // 3. Update the specific entry
        newEntries[index] = updatedEntry;

        // 4. Update Previous Entry (Maintain Continuity)
        // If the start time of this entry changed, the previous entry should end at this new start time.
        // CHECK: Only if they belong to the same DAY (date string equality)
        if (index > 0) {
            const prevEntry = newEntries[index - 1];
            // Only auto-adjust if the previous entry has an end time AND is on the same day
            if (prevEntry.endTime !== null && prevEntry.date === updatedEntry.date) {
                newEntries[index - 1] = {
                    ...prevEntry,
                    endTime: updatedEntry.startTime
                };
            }
        }

        // 5. Update Next Entry (Maintain Continuity)
        // If the end time of this entry changed, the next entry should start at this new end time.
        // CHECK: Only if they belong to the same DAY (date string equality)
        if (index < newEntries.length - 1 && updatedEntry.endTime !== null) {
            const nextEntry = newEntries[index + 1];
            if (nextEntry.date === updatedEntry.date) {
                newEntries[index + 1] = {
                    ...nextEntry,
                    startTime: updatedEntry.endTime
                };
            }
        }

        return newEntries;
      });
  };

  const handleDeleteEntry = (id: string) => {
    if (window.confirm("¿Seguro que quieres eliminar esta actividad?")) {
        setEntries(prev => prev.filter(e => e.id !== id));
        setEditingEntry(null);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startNewEntry(inputCode, inputComment);
  };

  const handleQuickSelect = (code: string) => {
    startNewEntry(code);
  };

  // Calculate active duration
  const activeDuration = activeEntry ? now - activeEntry.startTime : 0;

  // Filter suggestions based on input
  const filteredSuggestions = inputCode 
    ? suggestions.filter(s => s.toLowerCase().includes(inputCode.toLowerCase()))
    : recentProjects.length > 0 ? recentProjects : suggestions;

  return (
    <div className="flex h-screen w-screen bg-slate-50">
      <SettingsDialog 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)}
        onSelectFolder={handleSelectFolder}
        hasFolder={!!dirHandle}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />
      
      <EditEntryDialog 
        isOpen={!!editingEntry}
        onClose={() => setEditingEntry(null)}
        entry={editingEntry}
        onSave={handleSaveEntry}
        onDelete={handleDeleteEntry}
      />

      {/* Sidebar */}
      <aside className="w-20 md:w-64 bg-slate-900 text-slate-300 flex flex-col transition-all duration-300 flex-shrink-0 z-20 shadow-xl">
        <div className="p-6 flex items-center gap-3 text-white mb-6">
          <div className="bg-white p-1 rounded-lg flex-shrink-0 shadow-lg shadow-blue-900/20">
             <img 
                src="https://www.ingenieriayestructuras.com/wp-content/uploads/2018/11/LOGO-COLOR.png" 
                alt="Logo" 
                className="h-8 w-auto object-contain"
             />
          </div>
          <span className="font-bold text-lg hidden md:block tracking-tight leading-tight">Contador de Tiempos</span>
        </div>

        <nav className="flex-1 px-3 space-y-2">
          <button
            onClick={() => setView('tracker')}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all ${
              view === 'tracker' 
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' 
                : 'hover:bg-slate-800 hover:text-white'
            }`}
          >
            <LayoutDashboard size={20} />
            <span className="hidden md:block font-medium">Tracker Diario</span>
          </button>
          
          <button
            onClick={() => setView('stats')}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all ${
              view === 'stats' 
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' 
                : 'hover:bg-slate-800 hover:text-white'
            }`}
          >
            <History size={20} />
            <span className="hidden md:block font-medium">Informes</span>
          </button>

          <button
            onClick={() => setView('search')}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all ${
              view === 'search' 
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' 
                : 'hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Zap size={20} />
            <span className="hidden md:block font-medium">Buscador</span>
          </button>
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
          >
            <Settings size={20} />
            <span className="hidden md:block font-medium">Configuración</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        
        {/* Header / Active Task Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center shadow-sm z-10">
          <div className="flex items-center gap-4 overflow-hidden">
             {activeEntry ? (
                <div className="flex flex-col">
                    <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">En curso</span>
                    <h1 className="text-2xl font-bold text-slate-900 truncate max-w-md">{activeEntry.projectCode}</h1>
                </div>
             ) : (
                <div className="flex flex-col opacity-60">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Estado</span>
                    <h1 className="text-2xl font-bold text-slate-700 flex items-center gap-2">
                        <Coffee size={24} className="text-slate-400" />
                        <span>Pausado / Esperando</span>
                    </h1>
                </div>
             )}
          </div>

          <div className="flex items-center gap-4 md:gap-8">
            {/* Clocks Container */}
            <div className="flex flex-col items-end md:flex-row md:items-center md:gap-6">
                
                {/* Day Timer */}
                <div className="flex flex-col items-end opacity-80 hover:opacity-100 transition-opacity">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Jornada</span>
                    <div className="text-lg md:text-xl font-mono font-medium text-slate-500 tracking-tight tabular-nums leading-none">
                        {formatDuration(dayDuration)}
                    </div>
                </div>

                {/* Divider */}
                <div className="hidden md:block w-px h-8 bg-slate-200"></div>

                {/* Activity Timer */}
                <div className="flex flex-col items-end">
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-0.5">Actividad</span>
                     <div className={`text-3xl md:text-4xl font-mono font-bold tracking-tight tabular-nums leading-none transition-colors ${activeEntry ? 'text-slate-900' : 'text-slate-300'}`}>
                        {formatDuration(activeDuration)}
                    </div>
                </div>
            </div>
            
            <div className="flex items-center gap-2 border-l pl-4 border-slate-200">
                {activeEntry && (
                    <>
                    <button 
                        onClick={handleStopButton}
                        className="bg-red-50 hover:bg-red-100 text-red-600 p-3 rounded-full transition-colors border border-red-200 shadow-sm"
                        title="Detener contador actual"
                    >
                        <Square fill="currentColor" size={20} />
                    </button>
                    </>
                )}
                
                {/* Global Action Buttons */}
                <button 
                    onClick={handleEndDay}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-blue-600 rounded-lg transition-colors border border-transparent hover:border-slate-200 ml-2"
                    title="Finalizar Jornada y Guardar Reporte"
                >
                    <LogOut size={18} />
                    <span className="hidden md:inline">Fin Jornada</span>
                </button>
            </div>
          </div>
        </header>

        {/* View Content */}
        <div className="flex-1 overflow-hidden relative">
          {view === 'tracker' ? (
            <div className="h-full flex flex-col max-w-4xl mx-auto p-6 w-full">
              
              {/* Input Area */}
              <div className="mb-8 relative z-20">
                <form onSubmit={handleFormSubmit} className="space-y-3">
                    <div className="relative flex gap-2 items-stretch flex-wrap">
                        <div className="relative flex-1 group min-w-[200px]">
                            <input
                                ref={inputRef}
                                type="text"
                                value={inputCode}
                                onChange={(e) => {
                                    setInputCode(e.target.value);
                                    setShowSuggestions(true);
                                }}
                                onFocus={() => setShowSuggestions(true)}
                                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)} // Delay to allow click
                                placeholder="Escribe código de proyecto (ej. EST-712)..."
                                className="w-full pl-4 pr-4 py-4 text-lg bg-white border-2 border-slate-200 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm uppercase placeholder:normal-case font-semibold text-slate-900 placeholder:text-slate-400"
                            />
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                <Zap size={20} />
                            </div>

                            {/* Autocomplete Dropdown */}
                            {showSuggestions && filteredSuggestions.length > 0 && (
                                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200 z-50">
                                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                        Sugerencias
                                    </div>
                                    {filteredSuggestions.map((suggestion: string) => (
                                        <button
                                            key={suggestion}
                                            type="button"
                                            className="w-full text-left px-4 py-3 hover:bg-blue-50 text-slate-700 hover:text-blue-700 flex justify-between items-center transition-colors"
                                            onClick={() => {
                                                startNewEntry(suggestion);
                                                setShowSuggestions(false);
                                            }}
                                        >
                                            <span className="font-medium">{suggestion}</span>
                                            <ArrowRight size={14} className="opacity-0 group-hover:opacity-50" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        
                        <button 
                            type="submit"
                            disabled={!inputCode}
                            className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white px-8 rounded-xl font-semibold shadow-lg shadow-blue-600/20 transition-all flex items-center gap-2"
                        >
                            <Play size={20} fill="currentColor" />
                            <span>Iniciar</span>
                        </button>

                        {/* Break Button */}
                        <button
                          type="button"
                          onClick={() => startNewEntry('DESCANSO')}
                          className="bg-amber-50 hover:bg-amber-100 text-amber-700 border-2 border-amber-100 hover:border-amber-200 px-4 rounded-xl font-semibold transition-all flex items-center gap-2 shadow-sm whitespace-nowrap"
                          title="Registrar Descanso/Comida"
                        >
                          <Utensils size={20} />
                          <span className="hidden sm:inline">Descanso</span>
                        </button>

                         {/* Medical Button */}
                        <button
                          type="button"
                          onClick={() => startNewEntry('MÉDICO')}
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-2 border-emerald-100 hover:border-emerald-200 px-4 rounded-xl font-semibold transition-all flex items-center gap-2 shadow-sm whitespace-nowrap"
                          title="Registrar Visita Médica"
                        >
                          <Stethoscope size={20} />
                          <span className="hidden sm:inline">Médico</span>
                        </button>
                    </div>

                    <div className="relative">
                        <input
                            type="text"
                            value={inputComment}
                            onChange={(e) => setInputComment(e.target.value)}
                            placeholder="Añadir comentario (opcional)..."
                            className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:border-blue-400 focus:ring-2 focus:ring-blue-400/10 outline-none transition-all text-sm text-slate-700"
                        />
                    </div>
                </form>

                {/* Recent Tags (Quick Access) */}
                {recentProjects.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2 items-center">
                        <span className="text-xs font-medium text-slate-400 mr-2">Recientes:</span>
                        {recentProjects.map((code: string) => (
                            <button
                                key={code}
                                onClick={() => handleQuickSelect(code)}
                                className="px-3 py-1 bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-full text-sm font-medium transition-colors shadow-sm"
                            >
                                {code}
                            </button>
                        ))}
                    </div>
                )}
              </div>

              <div className="h-px bg-slate-200 mb-6 w-full"></div>

              {/* Timeline Section */}
              <Timeline 
                entries={entries} 
                onResume={(code) => startNewEntry(code)} 
                onEdit={(entry) => setEditingEntry(entry)}
              />
            </div>
          ) : view === 'stats' ? (
            <div className="h-full overflow-hidden">
                <StatsView entries={entries} onEdit={(entry) => setEditingEntry(entry)} />
            </div>
          ) : (
            <div className="h-full overflow-hidden">
                <SearchView 
                  entries={entries} 
                  onEdit={(entry) => setEditingEntry(entry)} 
                  directoryHandle={dirHandle}
                />
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;