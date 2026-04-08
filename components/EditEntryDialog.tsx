import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, Trash2 } from 'lucide-react';
import { TimeEntry } from '../types';

interface EditEntryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  entry: TimeEntry | null;
  onSave: (updatedEntry: TimeEntry) => void;
  onDelete: (id: string) => void;
}

const EditEntryDialog: React.FC<EditEntryDialogProps> = ({
  isOpen,
  onClose,
  entry,
  onSave,
  onDelete
}) => {
  const [projectCode, setProjectCode] = useState('');
  const [comment, setComment] = useState('');
  const [startTimeStr, setStartTimeStr] = useState('');
  const [endTimeStr, setEndTimeStr] = useState('');
  
  useEffect(() => {
    if (entry) {
      setProjectCode(entry.projectCode);
      setComment(entry.comment || '');
      setStartTimeStr(formatTimeForInput(entry.startTime));
      setEndTimeStr(entry.endTime ? formatTimeForInput(entry.endTime) : '');
    }
  }, [entry]);

  if (!isOpen || !entry) return null;

  // Helper: Get HH:MM from timestamp
  const formatTimeForInput = (timestamp: number): string => {
    const d = new Date(timestamp);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // Helper: Update timestamp with new HH:MM keeping the same date
  const updateTimestamp = (originalTimestamp: number, newTimeStr: string): number => {
    if (!newTimeStr) return originalTimestamp;
    
    const [hours, minutes] = newTimeStr.split(':').map(Number);
    const d = new Date(originalTimestamp);
    d.setHours(hours, minutes, 0, 0);
    return d.getTime();
  };

  const handleSave = () => {
    if (!projectCode.trim()) {
        alert("El código de proyecto no puede estar vacío");
        return;
    }

    const newStartTime = updateTimestamp(entry.startTime, startTimeStr);
    
    // Logic for end time:
    // If it was active (null) and user leaves it empty -> stays null (active)
    // If it was active and user puts time -> becomes stopped
    // If it was stopped and user clears it -> becomes active (null)
    
    let newEndTime: number | null = null;
    
    if (endTimeStr) {
        // User provided a time, calculate timestamp based on entry date (start date)
        newEndTime = updateTimestamp(entry.startTime, endTimeStr);
        
        // Validation
        if (newEndTime < newStartTime) {
            alert("La hora de fin no puede ser anterior a la de inicio.");
            return;
        }
    }

    onSave({
      ...entry,
      projectCode: projectCode.trim().toUpperCase(),
      comment: comment.trim(),
      startTime: newStartTime,
      endTime: newEndTime
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h3 className="font-bold text-lg text-slate-800">Editar Actividad</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Código Proyecto
            </label>
            <input
              type="text"
              value={projectCode}
              onChange={(e) => setProjectCode(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none font-bold text-slate-800 uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Comentario
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="¿Qué has hecho?"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none text-slate-800 text-sm min-h-[80px] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Inicio
              </label>
              <input
                type="time"
                value={startTimeStr}
                onChange={(e) => setStartTimeStr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none text-slate-800"
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 flex justify-between">
                <span>Fin</span>
                {!endTimeStr && <span className="text-blue-600 text-[10px]">En curso</span>}
              </label>
              <input
                type="time"
                value={endTimeStr}
                onChange={(e) => setEndTimeStr(e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg outline-none text-slate-800 ${
                    !endTimeStr ? 'border-blue-300 bg-blue-50/50 italic text-slate-400' : 'border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
                }`}
              />
            </div>
          </div>
          
          {!endTimeStr && (
              <div className="flex items-start gap-2 text-xs text-blue-600 bg-blue-50 p-2 rounded border border-blue-100">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <p>Esta actividad está activa. Introduce una hora de fin para detenerla manualmente.</p>
              </div>
          )}

        </div>

        <div className="bg-slate-50 px-6 py-4 flex justify-between items-center gap-2">
            <button 
                onClick={() => onDelete(entry.id)}
                className="px-3 py-2 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-lg transition-colors flex items-center gap-2 text-sm font-medium"
                title="Eliminar registro"
            >
                <Trash2 size={18} />
                <span className="hidden sm:inline">Eliminar</span>
            </button>

            <div className="flex items-center gap-2">
                <button
                onClick={onClose}
                className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg text-sm font-medium transition-colors"
                >
                Cancelar
                </button>
                <button
                onClick={handleSave}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-sm"
                >
                <Save size={16} />
                Guardar
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default EditEntryDialog;