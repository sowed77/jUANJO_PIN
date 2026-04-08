export interface TimeEntry {
  id: string;
  projectCode: string;
  startTime: number; // Timestamp
  endTime: number | null; // Timestamp or null if active
  date: string; // ISO Date string YYYY-MM-DD for grouping
  comment?: string;
}

export interface ProjectStats {
  projectCode: string;
  totalDuration: number; // in milliseconds
  color: string;
}

export type ViewMode = 'tracker' | 'stats' | 'search';
export type TimeRange = 'day' | 'week' | 'month' | 'year';

export interface GroupedData {
  [key: string]: number;
}