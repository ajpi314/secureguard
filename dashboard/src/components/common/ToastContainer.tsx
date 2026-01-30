import React from 'react';
import { Info, X } from 'lucide-react';
import { Toast } from '../../types';

export const ToastContainer = ({ toasts, removeToast }: any) => (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none px-4 md:px-0 w-full md:w-auto items-end no-print" role="status" aria-live="polite">
        {toasts.map((toast: Toast) => (
            <div key={toast.id} className="pointer-events-auto p-4 rounded-lg shadow-lg bg-white dark:bg-slate-800 border-l-4 border-indigo-500 flex items-center gap-3 animate-slideInRight">
                <Info className="w-5 h-5 text-indigo-500" /><p className="text-sm font-bold text-slate-700 dark:text-white">{toast.message}</p>
                <button onClick={() => removeToast(toast.id)} aria-label="Cerrar notificación"><X className="w-4 h-4 text-slate-400" /></button>
            </div>
        ))}
    </div>
);
