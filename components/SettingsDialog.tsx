import React, { useRef } from 'react';
import { X, FolderOpen, Check, Download, Upload, Database } from 'lucide-react';

interface SettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFolder: () => void;
  hasFolder: boolean;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

const SettingsDialog: React.FC<SettingsDialogProps> = ({ 
  isOpen, 
  onClose, 
  onSelectFolder, 
  hasFolder,
  onExportBackup,
  onImportBackup
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
    // Reset input so same file can be selected again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h3 className="font-bold text-lg text-slate-800">Configuración</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          
          {/* CSV Format Section */}
          <div>
            <h4 className="font-medium text-slate-900 mb-2">Formato CSV</h4>
            <p className="text-sm text-slate-500 mb-3">
              Los informes se generan usando <strong>punto y coma (;)</strong> como separador, optimizado para Excel en español.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-600 font-medium bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-100">
              <Check size={14} />
              Configuración activa
            </div>
          </div>

          <div className="h-px bg-slate-100"></div>

          {/* Folder Selection Section */}
          <div>
            <h4 className="font-medium text-slate-900 mb-2">Carpeta de Informes</h4>
            <p className="text-sm text-slate-500 mb-4">
              Selecciona una carpeta local para guardar automáticamente los informes al finalizar la jornada.
              <br/>
              <span className="text-xs opacity-80 italic">Nota: El navegador puede pedir permiso de escritura periódicamente por seguridad.</span>
            </p>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={onSelectFolder}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                  hasFolder 
                    ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' 
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 hover:border-slate-400'
                }`}
              >
                <FolderOpen size={18} />
                {hasFolder ? 'Cambiar carpeta' : 'Seleccionar carpeta'}
              </button>
            </div>
            
            {hasFolder && (
              <p className="text-xs text-blue-600 mt-2 text-center font-medium">
                ✓ Carpeta configurada
              </p>
            )}
          </div>

          <div className="h-px bg-slate-100"></div>

          {/* Backup / Restore Section */}
          <div>
            <h4 className="font-medium text-slate-900 mb-2 flex items-center gap-2">
              <Database size={16} className="text-slate-400" />
              Gestión de Datos
            </h4>
            <p className="text-sm text-slate-500 mb-4">
              Guarda una copia de seguridad de todo tu historial o restaura datos anteriores.
            </p>
            
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={onExportBackup}
                className="flex flex-col items-center justify-center gap-2 px-4 py-3 bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-700 rounded-xl transition-all shadow-sm"
              >
                <Download size={20} className="text-blue-600" />
                <span className="text-xs font-medium">Descargar Copia</span>
              </button>
              
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 px-4 py-3 bg-white border border-slate-200 hover:border-amber-300 hover:bg-amber-50 text-slate-700 rounded-xl transition-all shadow-sm"
              >
                <Upload size={20} className="text-amber-600" />
                <span className="text-xs font-medium">Restaurar Datos</span>
              </button>
              
              <input 
                type="file" 
                ref={fileInputRef}
                className="hidden" 
                accept=".json"
                onChange={handleFileChange}
              />
            </div>
          </div>

        </div>

        <div className="bg-slate-50 px-6 py-4 text-right">
          <button 
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsDialog;