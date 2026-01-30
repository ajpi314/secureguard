import { useState, useEffect } from 'react';

const safeParseJson = (value: string | null, fallback: any) => {
    if (!value) return fallback;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
};

export const usePersistedState = <T,>(key: string, fallback: T) => {
    const [state, setState] = useState<T>(() => {
        if (typeof window === 'undefined') return fallback;
        const raw = window.localStorage.getItem(key);
        if (!raw) return fallback;
        return safeParseJson(raw, fallback);
    });

    useEffect(() => {
        if (typeof window === 'undefined') return;
        window.localStorage.setItem(key, JSON.stringify(state));
    }, [key, state]);

    return [state, setState] as const;
};
