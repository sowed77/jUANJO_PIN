import React, { useMemo, useState, useRef } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { TimeEntry, TimeRange } from '../types';
import { CHART_COLORS } from '../constants';
import { isSameWeek, isSameMonth, isSameYear, formatDuration, addPeriods, getDateLabel, exportToCSV, formatTime } from '../utils';
import { Filter, ChevronLeft, ChevronRight, Download, CalendarDays, Clock, ArrowRightFromLine, Pencil } from 'lucide-react';

interface StatsViewProps {
  entries: TimeEntry[];
  onEdit: (entry: TimeEntry) => void;
}

const StatsView: React.FC<StatsViewProps> = ({ entries, onEdit }) => {
  const [range, setRange] = useState<TimeRange>('day');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const dateInputRef = useRef<HTMLInputElement>(null);

  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      const d = new Date(entry.startTime);

      if (range === 'day') {
        return d.toDateString() === selectedDate.toDateString();
      } else if (range === 'week') {
        return isSameWeek(d, selectedDate);
      } else if (range === 'month') {
        return isSameMonth(d, selectedDate);
      } else if (range === 'year') {
        return isSameYear(d, selectedDate);
      }
      return true;
    });
  }, [entries, range, selectedDate]);

  const data = useMemo(() => {
    const aggregated: Record<string, number> = {};
    
    filteredEntries.forEach(entry => {
      const duration = (entry.endTime || Date.now()) - entry.startTime;
      if (aggregated[entry.projectCode]) {
        aggregated[entry.projectCode] += duration;
      } else {
        aggregated[entry.projectCode] = duration;
      }
    });

    return Object.entries(aggregated)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredEntries]);

  // Calculate total time EXCLUDING 'DESCANSO'
  const totalTime = useMemo(() => {
      return data
        .filter(d => d.name !== 'DESCANSO')
        .reduce((acc, curr) => acc + curr.value, 0);
  }, [data]);

  // Calculate active project count excluding 'DESCANSO' and 'MÉDICO'
  const activeProjectCount = useMemo(() => {
    return data.filter(d => d.name !== 'DESCANSO' && d.name !== 'MÉDICO').length;
  }, [data]);

  // Calculate Start and End times for the day view
  const { startTime, endTime } = useMemo(() => {
    if (filteredEntries.length === 0) return { startTime: '-', endTime: '-' };
    
    // Sort by start time
    const sorted = [...filteredEntries].sort((a, b) => a.startTime - b.startTime);
    
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    
    return {
      startTime: formatTime(first.startTime),
      endTime: last.endTime ? formatTime(last.endTime) : 'En curso'
    };
  }, [filteredEntries]);

  const handlePrev = () => setSelectedDate(prev => addPeriods(prev, range, -1));
  const handleNext = () => setSelectedDate(prev => addPeriods(prev, range, 1));
  const handleToday = () => setSelectedDate(new Date());
  
  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      if (!val) return;

      const [yearStr, monthStr, dayStr] = val.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const day = parseInt(dayStr, 10);

      // Validate numbers
      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
          // Create date at noon to avoid timezone flipping
          const newDate = new Date(year, month - 1, day, 12, 0, 0);
          setSelectedDate(newDate);
      }
  };

  const handleCalendarClick = () => {
    if (dateInputRef.current) {
        try {
            // Try standard showPicker (modern browsers)
            if ('showPicker' in HTMLInputElement.prototype) {
                (dateInputRef.current as any).showPicker();
            } else {
                // Fallback
                dateInputRef.current.focus();
            }
        } catch (e) {
            // Fallback
            dateInputRef.current.focus();
        }
    }
  };

  const handleExport = () => {
    const filename = `Reporte_${range}_${selectedDate.toISOString().split('T')[0]}`;
    exportToCSV(filteredEntries, filename);
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-800 text-white p-3 rounded shadow-lg border border-slate-700">
          <p className="font-bold">{payload[0].name}</p>
          <p className="text-sm">{formatDuration(payload[0].value)}</p>
        </div>
      );
    }
    return null;
  };

  // Strict ISO YYYY-MM-DD format for input[type="date"]
  const dateInputValue = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const day = String(selectedDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, [selectedDate]);

  return (
    <div className="p-6 h-full overflow-y-auto bg-slate-50">
      {/* Header & Controls */}
      <div className="flex flex-col gap-6 mb-8">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">Informes y Análisis</h2>
            <p className="text-slate-500 text-sm">Control de tiempos por periodo</p>
          </div>

          <div className="flex items-center bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
            {(['day', 'week', 'month', 'year'] as TimeRange[]).map((r) => (
              <button
                key={r}
                onClick={() => { setRange(r); setSelectedDate(new Date()); }}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors capitalize ${
                  range === r
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {r === 'day' ? 'Día' : r === 'week' ? 'Semana' : r === 'month' ? 'Mes' : 'Año'}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="flex flex-col lg:flex-row items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm gap-4">
          
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
              <button onClick={handlePrev} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors border border-slate-200 sm:border-transparent" title="Anterior">
                <ChevronLeft size={20} />
              </button>
              
              {/* Direct Native Date Picker */}
              <div className="relative flex items-center gap-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg hover:border-blue-300 transition-all group flex-1 sm:flex-none justify-center">
                  <button 
                    type="button"
                    onClick={handleCalendarClick}
                    className="p-1 hover:bg-slate-100 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    title="Abrir calendario"
                  >
                     <CalendarDays size={20} className="text-slate-400 group-hover:text-blue-500" />
                  </button>
                  <input 
                      ref={dateInputRef}
                      type="date" 
                      value={dateInputValue}
                      onChange={handleDateChange}
                      className="bg-transparent border-none outline-none text-slate-700 font-semibold text-base cursor-pointer w-36"
                      title="Seleccionar fecha específica"
                  />
              </div>

              <button onClick={handleNext} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors border border-slate-200 sm:border-transparent" title="Siguiente">
                <ChevronRight size={20} />
              </button>
            </div>
            
            {/* Text Label for context (Month/Week display) */}
            <div className="hidden sm:block px-2 text-sm font-medium text-slate-500">
               {getDateLabel(selectedDate, range)}
            </div>
          </div>
            
          <div className="flex items-center gap-3 w-full lg:w-auto">
            <button onClick={handleToday} className="px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap">
                Ir a Hoy
            </button>

            <div className="h-8 w-px bg-slate-200 mx-1 hidden lg:block"></div>

            <button 
                onClick={handleExport}
                disabled={filteredEntries.length === 0}
                className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
            >
                <Download size={18} />
                <span>Exportar CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className={`grid grid-cols-1 ${range === 'day' ? 'md:grid-cols-5' : 'md:grid-cols-3'} gap-4 mb-8`}>
        
        {/* Time Stats - Only show on Day view */}
        {range === 'day' && (
            <>
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                    <div className="flex items-center gap-2 mb-1">
                        <Clock size={14} className="text-blue-500"/>
                        <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Inicio Jornada</p>
                    </div>
                    <p className="text-2xl font-bold text-slate-800 mt-auto">{startTime}</p>
                </div>
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                    <div className="flex items-center gap-2 mb-1">
                        <ArrowRightFromLine size={14} className="text-red-500"/>
                        <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Fin Jornada</p>
                    </div>
                    <p className="text-2xl font-bold text-slate-800 mt-auto">{endTime}</p>
                </div>
            </>
        )}

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col">
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Total Imputado</p>
          <p className="text-3xl font-bold text-slate-800 mt-auto">{formatDuration(totalTime)}</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Nº Proyectos</p>
            <p className="text-3xl font-bold text-slate-800 mt-auto">{activeProjectCount}</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Más Activo</p>
            <p className="text-xl font-bold text-blue-600 truncate mt-auto" title={data.length > 0 ? data[0].name : ''}>
                {data.length > 0 ? data[0].name : '-'}
            </p>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
          <Filter className="w-12 h-12 mb-4 opacity-20" />
          <p>No hay datos registrados para este periodo.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Bar Chart */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-semibold mb-6 text-slate-700">Tiempo por Proyecto</h3>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" hide />
                    <YAxis 
                      type="category" 
                      dataKey="name" 
                      width={100} 
                      tick={{fontSize: 12, fill: '#64748b'}} 
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{fill: '#f1f5f9'}} />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {data.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Pie Chart */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-semibold mb-6 text-slate-700">Distribución Porcentual</h3>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {data.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{fontSize: '12px'}} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          
          {/* Detailed Entry List - Visible only in Day view */}
          {range === 'day' && (
            <div className="mt-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
               <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                  <h3 className="font-semibold text-slate-700">Registro Detallado</h3>
               </div>
               <div className="divide-y divide-slate-100">
                  {filteredEntries.sort((a,b) => a.startTime - b.startTime).map(entry => (
                     <div key={entry.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-slate-50 transition-colors group gap-2">
                        <div className="flex-1 min-w-0">
                           <div className="flex items-center gap-3 mb-1">
                              <span className="font-bold text-slate-700">{entry.projectCode}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tracking-wider uppercase ${
                                entry.projectCode === 'DESCANSO' ? 'bg-amber-100 text-amber-700' : 
                                entry.projectCode === 'MÉDICO' ? 'bg-emerald-100 text-emerald-700' : 
                                'bg-blue-50 text-blue-600'
                             }`}>
                                {entry.projectCode === 'DESCANSO' ? 'Descanso' : entry.projectCode === 'MÉDICO' ? 'Médico' : 'Proyecto'}
                             </span>
                           </div>
                           <div className="text-xs text-slate-500 font-mono flex items-center gap-2">
                              <span>{formatTime(entry.startTime)}</span>
                              <span>➔</span>
                              <span>{entry.endTime ? formatTime(entry.endTime) : 'En curso'}</span>
                           </div>
                        </div>
                        
                        <div className="flex items-center gap-4 self-end sm:self-center">
                           <div className="font-mono font-medium text-slate-600">
                              {formatDuration((entry.endTime || Date.now()) - entry.startTime)}
                           </div>
                           <button 
                              onClick={() => onEdit(entry)} 
                              className="p-2 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Editar registro"
                           >
                              <Pencil size={16} />
                           </button>
                        </div>
                     </div>
                  ))}
               </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default StatsView;