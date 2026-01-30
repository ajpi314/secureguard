import React, { useState, useMemo } from 'react';
import { Card } from '../components/ui/Card';
import { Search } from 'lucide-react';
import { toCsvCell } from '../utils/exports';
import { formatDateTime, formatIso } from '../utils/formatters';
import { AuditEvent } from '../types';

export const Audit = ({ auditEvents, t, maskValue, onAuditExport }: any) => {
    const [query, setQuery] = useState('');
    const [actionFilter, setActionFilter] = useState('all');
    const [actorFilter, setActorFilter] = useState('all');
    const [range, setRange] = useState<'24h' | '7d' | '30d' | 'all'>('7d');

    const actions = useMemo(() => {
        const values = (auditEvents || []).map((event: AuditEvent) => event.action);
        return Array.from(new Set(values)).sort();
    }, [auditEvents]); // Changed to use Array.from instead of spread for set

    const actors = useMemo(() => {
        const values = (auditEvents || []).map((event: AuditEvent) => event.actor);
        return Array.from(new Set(values)).sort();
    }, [auditEvents]);

    const rangeMs = useMemo(() => {
        if (range === '24h') return 24 * 60 * 60 * 1000;
        if (range === '7d') return 7 * 24 * 60 * 60 * 1000;
        if (range === '30d') return 30 * 24 * 60 * 60 * 1000;
        return null;
    }, [range]);

    const filtered = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();
        const now = Date.now();
        return (auditEvents || []).filter((event: AuditEvent) => {
            if (rangeMs && now - event.ts > rangeMs) return false;
            if (actionFilter !== 'all' && event.action !== actionFilter) return false;
            if (actorFilter !== 'all' && event.actor !== actorFilter) return false;
            if (!normalizedQuery) return true;
            const haystack = `${event.action} ${event.actor} ${event.meta || ''}`.toLowerCase();
            return haystack.includes(normalizedQuery);
        });
    }, [auditEvents, query, actionFilter, actorFilter, rangeMs]);

    const exportCsv = () => {
        const header = ['timestamp', 'actor', 'action', 'meta'].map(toCsvCell).join(',');
        const rows = filtered.map((event: AuditEvent) => ([
            formatIso(event.ts),
            maskValue(event.actor),
            event.action,
            maskValue(event.meta || '')
        ].map(toCsvCell).join(',')));
        const csv = [header, ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `secureguard-audit-${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        if (onAuditExport) onAuditExport('audit_export_csv', `count=${filtered.length}`);
    };

    return (
        <div className="space-y-6 animate-fadeIn pb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold dark:text-white">{t('auditTrail')}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t('auditDesc')}</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={exportCsv} className="px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-200">
                        {t('exportCsv')}
                    </button>
                </div>
            </div>

            <Card className="p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="search"
                            placeholder={t('auditSearch')}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 pl-9 text-xs bg-white dark:bg-slate-800"
                        />
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-slate-400 font-bold">{t('auditAction')}</label>
                        <select
                            value={actionFilter}
                            onChange={(e) => setActionFilter(e.target.value)}
                            className="mt-2 w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs bg-white dark:bg-slate-800"
                        >
                            <option value="all">{t('auditAllActions')}</option>
                            {actions.map((action: any) => (
                                <option key={action} value={action}>{action}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-slate-400 font-bold">{t('auditActor')}</label>
                        <select
                            value={actorFilter}
                            onChange={(e) => setActorFilter(e.target.value)}
                            className="mt-2 w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs bg-white dark:bg-slate-800"
                        >
                            <option value="all">{t('auditAllActors')}</option>
                            {actors.map((actor: any) => (
                                <option key={actor} value={actor}>{maskValue(actor)}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-slate-400 font-bold">{t('auditRange')}</label>
                        <select
                            value={range}
                            onChange={(e) => setRange(e.target.value as '24h' | '7d' | '30d' | 'all')}
                            className="mt-2 w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs bg-white dark:bg-slate-800"
                        >
                            <option value="24h">24h</option>
                            <option value="7d">7d</option>
                            <option value="30d">30d</option>
                            <option value="all">{t('allStatuses')}</option>
                        </select>
                    </div>
                </div>
                <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">{filtered.length} {t('auditEvents')}</div>
            </Card>

            <Card className="overflow-hidden">
                {filtered.length === 0 ? (
                    <div className="px-4 py-6 text-xs text-slate-500">{t('noAuditEvents')}</div>
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                        {filtered.map((event: AuditEvent) => (
                            <div key={event.id} className="flex items-start justify-between gap-4 px-4 py-3">
                                <div className="space-y-1">
                                    <span className="inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                                        {event.action}
                                    </span>
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{maskValue(event.actor)}</p>
                                    {event.meta && (
                                        <p className="text-[11px] text-slate-400">{maskValue(event.meta)}</p>
                                    )}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono">{formatDateTime(event.ts)}</div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
};
