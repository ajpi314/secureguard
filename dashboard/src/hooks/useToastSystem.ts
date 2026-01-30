import { useState, useCallback } from 'react';
import { ToastType, Toast } from '../types'; // Adjust generic "Toast" if needed, "Toast" type was seen in App.tsx

// Re-defining Toast locally if it's not exported properly from types/index.ts yet, 
// but I extracted it. Let's check imports later.
// Actually I extracted "ToastType" but did I extract "Toast"?
// Checking types/index.ts content...
// I extracted: type Toast = { id: string; message: string; type: ToastType; };
// So I need to export it in types/index.ts. I recalled extracting it.

export const useToastSystem = () => {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const addToast = useCallback((message: string, type: ToastType = 'info') => {
        const id = `toast-${Date.now()}-${Math.random()}`;
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 5000);
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    return { toasts, addToast, removeToast };
};
