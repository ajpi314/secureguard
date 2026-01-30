import React from 'react';

export const Badge = ({ severity, label }: { severity: string; label?: string }) => {
    const palette: Record<string, string> = {
        critical: 'bg-red-100 text-red-700',
        high: 'bg-red-100 text-red-700',
        medium: 'bg-amber-100 text-amber-700',
        low: 'bg-emerald-100 text-emerald-700',
        warning: 'bg-amber-100 text-amber-700',
        active: 'bg-red-100 text-red-700',
        investigating: 'bg-blue-100 text-blue-700',
        resolved: 'bg-emerald-100 text-emerald-700'
    };

    const color = palette[severity] || 'bg-slate-100 text-slate-700';

    return <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${color}`}>{label || severity.toUpperCase()}</span>;
};
