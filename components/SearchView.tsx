import React, { useState, useMemo } from 'react';
import { TimeEntry } from '../types';
import { formatDuration, formatTime, formatDate, exportToCSV } from '../utils';
import { Search, Calendar, Clock, MessageSquare, ChevronRight, Filter, Download, CheckSquare, Square } from 'lucide-react';

interface SearchViewProps {
  entries: TimeEntry[];
  onEdit: (entry: TimeEntry) => void;
  directoryHandle?: any;
}

type FilterMode = 'total' | 'month';

const SearchView: React.FC<SearchViewProps> = ({ entries, onEdit, directoryHandle }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('total');
  const [showOnlyWithComments, setShowOnlyWithComments] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // Get unique project codes for suggestions
  const projectCodes = useMemo(() => {
    return Array.from(new Set(entries.map(e => e.projectCode))).sort();
  }, [entries]);

  // Filter entries based on search term, month, and comments
  const filteredEntries = useMemo(() => {
    if (!searchTerm) return [];

    return entries.filter(e => {
      const matchesSearch = e.projectCode.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;

      if (filterMode === 'month') {
        const entryMonth = e.date.substring(0, 7); // YYYY-MM
        if (entryMonth !== selectedMonth) return false;
      }

      if (showOnlyWithComments && !e.comment) {
        return false;
      }

      return true;
    }).sort((a, b) => b.startTime - a.startTime);
  }, [entries, searchTerm, filterMode, selectedMonth, showOnlyWithComments]);

  // Calculate total duration for filtered entries
  const totalDuration = useMemo(() => {
    return filteredEntries.reduce((acc, e) => {
      const end = e.endTime || Date.now();
      return acc + (end - e.startTime);
    }, 0);
  }, [filteredEntries]);

  // Group entries by date
  const groupedEntries = useMemo(() => {
    const groups: { [date: string]: TimeEntry[] } = {};
    filteredEntries.forEach(e => {
      if (!groups[e.date]) groups[e.date] = [];
      groups[e.date].push(e);
    });
    return groups;
  }, [filteredEntries]);

  // Get available months for the filter
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    entries.forEach(e => months.add(e.date.substring(0, 7)));
    return Array.from(months).sort().reverse();
  }, [entries]);

  const handleExport = async () => {
    if (filteredEntries.length === 0) return;
    
    const filename = `Busqueda_${searchTerm}_${filterMode === 'month' ? selectedMonth : 'Total'}${showOnlyWithComments ? '_SoloComentarios' : ''}`;
    
    try {
      const success = await exportToCSV(filteredEntries, filename, directoryHandle);
      if (success) {
        alert("Informe guardado correctamente.");
      }
    } catch (err) {
      console.error("Export failed", err);
      alert("Error al exportar el informe.");
    }
  };

  return (
    <div className="h-full flex flex-col max-w-5xl mx-auto p-6 w-full overflow-hidden">
      <div className="mb-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Search className="text-blue-600" />
            Buscador de Proyectos
          </h2>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
              <button
                onClick={() => setFilterMode('total')}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                  filterMode === 'total' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Total
              </button>
              <button
                onClick={() => setFilterMode('month')}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                  filterMode === 'month' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Por Mes
              </button>
            </div>

            {searchTerm && (
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-all shadow-md shadow-emerald-600/20"
                title="Exportar resultados a CSV"
              >
                <Download size={18} />
                <span>Exportar</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
          <div className="md:col-span-2 relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por código de proyecto..."
              className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm font-medium text-slate-800"
            />
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          </div>

          {filterMode === 'month' && (
            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm font-medium text-slate-800 appearance-none"
              >
                {availableMonths.map(m => (
                  <option key={m} value={m}>
                    {new Date(m + '-01').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
                  </option>
                ))}
              </select>
              <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            </div>
          )}

          <div className="flex items-center">
            <button
              onClick={() => setShowOnlyWithComments(!showOnlyWithComments)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all border ${
                showOnlyWithComments 
                  ? 'bg-blue-50 border-blue-200 text-blue-700' 
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {showOnlyWithComments ? <CheckSquare size={18} className="text-blue-600" /> : <Square size={18} />}
              <span className="text-sm font-medium">Solo con comentarios</span>
            </button>
          </div>
        </div>
      </div>

      {searchTerm ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="bg-blue-600 text-white p-4 rounded-xl shadow-lg mb-6 flex justify-between items-center">
            <div>
              <p className="text-blue-100 text-xs font-bold uppercase tracking-wider mb-1">Tiempo Total Acumulado</p>
              <h3 className="text-3xl font-mono font-bold">{formatDuration(totalDuration)}</h3>
            </div>
            <div className="text-right">
              <p className="text-blue-100 text-xs font-bold uppercase tracking-wider mb-1">Registros</p>
              <h3 className="text-2xl font-bold">{filteredEntries.length}</h3>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pr-2 space-y-8 pb-10">
            {Object.keys(groupedEntries).sort().reverse().map(date => (
              <div key={date} className="space-y-3">
                <div className="flex items-center gap-3 sticky top-0 bg-slate-50/95 backdrop-blur-sm py-2 z-10">
                  <div className="h-px flex-1 bg-slate-200"></div>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">
                    {formatDate(date)}
                  </span>
                  <div className="h-px flex-1 bg-slate-200"></div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {groupedEntries[date].map(entry => (
                    <div 
                      key={entry.id}
                      onClick={() => onEdit(entry)}
                      className="group bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                            <Clock size={16} />
                          </div>
                          <span className="font-mono font-bold text-slate-700">
                            {formatTime(entry.startTime)} {entry.endTime ? `→ ${formatTime(entry.endTime)}` : '(En curso)'}
                          </span>
                        </div>
                        {entry.comment && (
                          <div className="flex items-start gap-2 mt-2">
                            <MessageSquare size={14} className="text-slate-400 shrink-0 mt-0.5" />
                            <p className="text-sm text-slate-600 italic leading-relaxed">{entry.comment}</p>
                          </div>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-4 justify-between md:justify-end">
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Duración</p>
                          <p className="text-lg font-mono font-bold text-slate-800">
                            {formatDuration(entry.endTime ? entry.endTime - entry.startTime : Date.now() - entry.startTime)}
                          </p>
                        </div>
                        <ChevronRight className="text-slate-300 group-hover:text-blue-500 transition-colors" size={20} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {filteredEntries.length === 0 && (
              <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300">
                <Search className="mx-auto text-slate-300 mb-4" size={48} />
                <p className="text-slate-500 font-medium">No se han encontrado registros para "{searchTerm}"</p>
                {filterMode === 'month' && <p className="text-slate-400 text-sm mt-1">Prueba a cambiar el mes o el modo de filtro.</p>}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-20 opacity-60">
          <div className="w-24 h-24 bg-slate-200 rounded-full flex items-center justify-center mb-6">
            <Search size={40} className="text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-700 mb-2">Buscador de Actividad</h3>
          <p className="text-slate-500 max-w-md">
            Introduce un código de proyecto para ver todo el historial de tiempo dedicado, comentarios y fechas.
          </p>
          
          {projectCodes.length > 0 && (
            <div className="mt-8 w-full max-w-lg">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Proyectos Recientes</p>
              <div className="flex flex-wrap justify-center gap-2">
                {projectCodes.slice(0, 10).map(code => (
                  <button
                    key={code}
                    onClick={() => setSearchTerm(code)}
                    className="px-4 py-2 bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-600 rounded-xl text-sm font-medium transition-all shadow-sm"
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchView;
