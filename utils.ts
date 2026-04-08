import { TimeEntry, TimeRange } from './types';

export const formatDuration = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

export const formatDurationDecimal = (ms: number): string => {
  const hours = ms / (1000 * 60 * 60);
  return hours.toFixed(2);
};

export const formatTime = (timestamp: number): string => {
  return new Date(timestamp).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatDate = (dateStr: string): string => {
  return new Date(dateStr).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
};

export const getTodayDateString = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

export const getISOWeek = (d: Date): number => {
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
};

export const isSameWeek = (d1: Date, d2: Date): boolean => {
  return getISOWeek(d1) === getISOWeek(d2) && d1.getFullYear() === d2.getFullYear();
};

export const isSameMonth = (d1: Date, d2: Date): boolean => {
  return d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear();
};

export const isSameYear = (d1: Date, d2: Date): boolean => {
  return d1.getFullYear() === d2.getFullYear();
};

export const addPeriods = (date: Date, range: TimeRange, amount: number): Date => {
  const newDate = new Date(date);
  if (range === 'day') {
    newDate.setDate(newDate.getDate() + amount);
  } else if (range === 'week') {
    newDate.setDate(newDate.getDate() + (amount * 7));
  } else if (range === 'month') {
    newDate.setMonth(newDate.getMonth() + amount);
  } else if (range === 'year') {
    newDate.setFullYear(newDate.getFullYear() + amount);
  }
  return newDate;
};

export const getDateLabel = (date: Date, range: TimeRange): string => {
  if (range === 'day') {
    return date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } else if (range === 'week') {
    const weekNum = getISOWeek(date);
    return `Semana ${weekNum}, ${date.getFullYear()}`;
  } else if (range === 'month') {
    return date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  } else {
    return date.getFullYear().toString();
  }
};

export const downloadBackup = (entries: TimeEntry[]) => {
  const dataStr = JSON.stringify(entries, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `backup_contador_tiempos_${getTodayDateString()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportToCSV = async (entries: TimeEntry[], filename: string, directoryHandle?: any) => {
  if (!entries || entries.length === 0) return false;

  // Calculate Day Summaries for Header
  // Sort by start time to find the absolute first and last
  const sorted = [...entries].sort((a, b) => a.startTime - b.startTime);
  const firstEntry = sorted[0];
  const lastEntry = sorted[sorted.length - 1];

  // Calculate total duration (Total Imputado - Excluding Break)
  const totalDuration = entries.reduce((acc, e) => {
    // Exclude break times from the Total Imputed sum in the header
    if (e.projectCode === 'DESCANSO') return acc; 
    
    const end = e.endTime ? e.endTime : Date.now();
    return acc + (end - e.startTime);
  }, 0);

  const dayStartStr = formatTime(firstEntry.startTime);
  const dayEndStr = lastEntry.endTime ? formatTime(lastEntry.endTime) : 'En curso';
  
  // Construct CSV Content with Summary Header
  const summaryBlock = [
    `REPORTE DE ACTIVIDAD`,
    `Fecha Generación;${new Date().toLocaleDateString('es-ES')}`,
    `Periodo/Fecha Datos;${firstEntry.date}`,
    `Hora Inicio Jornada;${dayStartStr}`,
    `Hora Fin Jornada;${dayEndStr}`,
    `Tiempo Total Imputado (Sin descansos);${formatDuration(totalDuration)}`,
    ``, // Empty line separator
  ].join('\n');

  // Data Table Header
  const headers = ['ID', 'Fecha', 'Proyecto', 'Inicio', 'Fin', 'Duración', 'Horas Decimales', 'Comentario'];
  
  // Data Rows
  const rows = entries.map(e => {
    const start = new Date(e.startTime);
    const end = e.endTime ? new Date(e.endTime) : new Date();
    const duration = end.getTime() - start.getTime();
    
    return [
      e.id,
      e.date,
      `"${e.projectCode}"`,
      formatTime(e.startTime),
      e.endTime ? formatTime(e.endTime) : 'En curso',
      formatDuration(duration),
      formatDurationDecimal(duration).replace('.', ','),
      `"${(e.comment || '').replace(/"/g, '""')}"`
    ].join(';');
  });

  const csvContent = '\uFEFF' + summaryBlock + [headers.join(';'), ...rows].join('\n');
  
  // Attempt to write to directory handle
  if (directoryHandle) {
    try {
      const fileHandle = await directoryHandle.getFileHandle(`${filename}.csv`, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(csvContent);
      await writable.close();
      return true;
    } catch (err) {
      console.warn("Cannot write to directory handle directly, falling back to download.", err);
    }
  }

  // Fallback: Standard Browser Download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return false;
};