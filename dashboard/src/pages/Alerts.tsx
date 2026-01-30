import React, { useState, useEffect } from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { RefreshCw, Search, AlertTriangle, CheckCircle } from 'lucide-react';
import { Alert, Device, SavedAlertView, AlertStatus, AnalystOption, OutboxSummary, OutboxEntry } from '../types';
import { usePersistedState } from '../hooks/usePersistedState';
import { formatDateTime, getSlaInfo, getSlaProgress } from '../utils/formatters';
import { exportAlertsCsv, exportAlertsPdf } from '../utils/exports';
import { toCsvCell } from '../utils/exports';

export const Alerts = ({ alerts, devices, t, analysts, onAssignAlert, onSelectAlert, onUpdateAlertStatus, currentUser, onAuditExport, maskValue, isLoading, lastUpdatedAt, onRefresh, isRefreshing, outboxEntries, outboxSummary }: any) => {
    const [filters, setFilters] = usePersistedState('sg-alert-filters', { status: 'all', severity: 'all', query: '' });
    const [focusMode, setFocusMode] = usePersistedState<boolean>('sg-alert-focus', false);
    const [savedViews, setSavedViews] = usePersistedState<SavedAlertView[]>('sg-alert-views', []);
    const defaultColumnPrefs = {
        device: true,
        severity: true,
        status: true,
        sla: true,
        assigned: true,
        occurrences: true
    };
    const [columnPrefs, setColumnPrefs] = usePersistedState<Record<string, boolean>>('sg-alert-columns', defaultColumnPrefs);
    const [showColumns, setShowColumns] = useState(false);
    const visibleColumnCount = 2
        + (columnPrefs.device ? 1 : 0)
        + (columnPrefs.severity ? 1 : 0)
        + (columnPrefs.status ? 1 : 0)
        + (columnPrefs.sla ? 1 : 0)
        + (columnPrefs.assigned ? 1 : 0)
        + (columnPrefs.occurrences ? 1 : 0);

    useEffect(() => {
        setColumnPrefs(prev => ({ ...defaultColumnPrefs, ...prev }));
    }, [setColumnPrefs]);

    const statusFilter = filters.status as 'all' | AlertStatus;
    const severityFilter = filters.severity as 'all' | 'critical' | 'high' | 'medium' | 'low';
    const query = filters.query || '';

    const updateFilter = (key: 'status' | 'severity' | 'query', value: string) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const statusLabels: Record<AlertStatus, string> = {
        active: t('statusNew'),
        new: t('statusNew'),
        investigating: t('statusInvestigating'),
        resolved: t('statusResolved'),
        false_positive: t('statusFalsePositive')
    };

    const severityLabels: Record<string, string> = {
        critical: t('severityCritical'),
        high: t('severityHigh'),
        medium: t('severityMedium'),
        low: t('severityLow')
    };

    if (isLoading) {
        return (
            <div className="space-y-6 animate-fadeIn pb-10">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold dark:text-white">{t('triageTitle')}</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{t('triageDesc')}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {Array.from({ length: 4 }).map((_, idx) => (
                            <div key={idx} className="h-9 w-24 rounded-lg bg-slate-100 dark:bg-slate-700 animate-pulse" />
                        ))}
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {Array.from({ length: 3 }).map((_, idx) => (
                        <Card key={idx} className="p-4">
                            <div className="h-4 w-24 rounded bg-slate-100 dark:bg-slate-700 animate-pulse mb-2"></div>
                            <div className="h-7 w-16 rounded bg-slate-100 dark:bg-slate-700 animate-pulse"></div>
                        </Card>
                    ))}
                </div>
                <Card className="p-6">
                    <div className="space-y-3">
                        {Array.from({ length: 6 }).map((_, idx) => (
                            <div key={idx} className="h-10 rounded bg-slate-100 dark:bg-slate-700 animate-pulse"></div>
                        ))}
                    </div>
                </Card>
            </div>
        );
    }

    const normalizedQuery = query.trim().toLowerCase();
    const enrichedAlerts = alerts.map((alert: Alert) => ({
        ...alert,
        device: devices.find((d: Device) => d.id === alert.deviceId)
    }));

    const filtered = enrichedAlerts.filter((alert: any) => {
        const matchesStatus = statusFilter === 'all' || alert.status === statusFilter;
        const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
        const focusSeverity = ['critical', 'high'];
        const focusStatus = ['new', 'investigating'];
        const matchesFocus = !focusMode || (focusSeverity.includes(alert.severity) && focusStatus.includes(alert.status));
        const haystack = `${alert.type} ${alert.hostname} ${alert.device?.hostname || ''} ${alert.device?.user || ''}`.toLowerCase();
        const matchesQuery = !normalizedQuery || haystack.includes(normalizedQuery);
        return matchesStatus && matchesSeverity && matchesQuery && matchesFocus;
    });

    const statusCounts = {
        new: alerts.filter((a: Alert) => a.status === 'new').length,
        investigating: alerts.filter((a: Alert) => a.status === 'investigating').length,
        resolved: alerts.filter((a: Alert) => a.status === 'resolved').length
    };

    const outboxStatusLabels: Record<string, string> = {
        pending: t('outboxStatusPending'),
        processing: t('outboxStatusProcessing'),
        retry: t('outboxStatusRetry'),
        failed: t('outboxStatusFailed'),
        sent: t('outboxStatusSent'),
        skipped: t('outboxStatusSkipped')
    };
    const outboxStatusStyles: Record<string, string> = {
        pending: 'bg-amber-100 text-amber-700',
        processing: 'bg-blue-100 text-blue-700',
        retry: 'bg-amber-100 text-amber-700',
        failed: 'bg-red-100 text-red-700',
        sent: 'bg-emerald-100 text-emerald-700',
        skipped: 'bg-slate-200 text-slate-600'
    };
    const outboxDefaults: OutboxSummary = {
        pending: 0,
        processing: 0,
        retry: 0,
        failed: 0,
        sent: 0,
        skipped: 0
    };
    const mergedOutboxSummary = { ...outboxDefaults, ...(outboxSummary || {}) };
    const recentOutbox = Array.isArray(outboxEntries) ? outboxEntries.slice(0, 6) : [];

    const statusRank: Record<AlertStatus, number> = { active: 0, new: 0, investigating: 1, resolved: 2, false_positive: 3 };

    const sortedAlerts = [...filtered].sort((a: Alert, b: Alert) => {
        const rank = statusRank[a.status] - statusRank[b.status];
        if (rank !== 0) return rank;
        return (b.score || 0) - (a.score || 0);
    });

    const handleRowAction = (event: React.MouseEvent, action: () => void) => {
        event.stopPropagation();
        action();
    };

    const toggleColumn = (key: string) => {
        setColumnPrefs(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const resetFilters = () => {
        setFilters({ status: 'all', severity: 'all', query: '' });
        setFocusMode(false);
    };

    const saveCurrentView = () => {
        const name = typeof window !== 'undefined' ? window.prompt(t('viewNamePrompt')) : null;
        if (!name) return;
        const view: SavedAlertView = {
            id: `view-${Date.now()}`,
            name,
            filters: { status: statusFilter, severity: severityFilter, query, focusMode },
            columns: columnPrefs
        };
        setSavedViews(prev => [view, ...prev].slice(0, 10));
    };

    const applyView = (view: SavedAlertView) => {
        setFilters({ status: view.filters.status, severity: view.filters.severity, query: view.filters.query });
        setFocusMode(view.filters.focusMode);
        setColumnPrefs(view.columns || columnPrefs);
    };

    const deleteView = (viewId: string) => {
        setSavedViews(prev => prev.filter(view => view.id !== viewId));
    };

    const lastUpdatedLabel = lastUpdatedAt ? formatDateTime(lastUpdatedAt) : '-';

    return (
        <div className="space-y-6 animate-fadeIn pb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold dark:text-white">{t('triageTitle')}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t('triageDesc')}</p>
                </div>
                <div className="flex flex-col md:flex-row gap-2 md:items-center">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="uppercase tracking-wide text-[10px] text-slate-400">{t('lastUpdated')}</span>
                        <span className="font-semibold text-slate-600 dark:text-slate-200">{lastUpdatedLabel}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={onRefresh}
                            disabled={isRefreshing}
                            className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                            {t('refreshNow')}
                        </button>
                        <button
                            onClick={() => exportAlertsCsv(sortedAlerts, maskValue, t, onAuditExport)}
                            className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                        >
                            {t('exportCsv')}
                        </button>
                        <button
                            onClick={() => exportAlertsPdf(sortedAlerts, maskValue, t, onAuditExport)}
                            className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                        >
                            {t('exportPdf')}
                        </button>
                        <button
                            onClick={saveCurrentView}
                            className="px-3 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                        >
                            Guardar vista
                        </button>
                        <button
                            onClick={resetFilters}
                            className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                        >
                            Reset
                        </button>
                        <button
                            onClick={() => setFocusMode(!focusMode)}
                            className={`px-3 py-2 text-xs font-bold rounded-lg ${focusMode ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200'}`}
                        >
                            Focus
                        </button>
                        <div className="relative">
                            <button
                                onClick={() => setShowColumns(!showColumns)}
                                className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                            >
                                Columnas
                            </button>
                            {showColumns && (
                                <div className="absolute right-0 mt-2 w-48 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg p-3 z-20">
                                    {[
                                        { key: 'device', label: t('deviceContext') },
                                        { key: 'severity', label: t('severityFilter') },
                                        { key: 'status', label: t('statusFilter') },
                                        { key: 'sla', label: t('slaLabel') },
                                        { key: 'occurrences', label: t('occurrences') },
                                        { key: 'assigned', label: t('assigned') }
                                    ].map(option => (
                                        <label key={option.key} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 py-1">
                                            <span>{option.label}</span>
                                            <input
                                                type="checkbox"
                                                checked={!!columnPrefs[option.key]}
                                                onChange={() => toggleColumn(option.key)}
                                                className="h-4 w-4 text-indigo-600"
                                            />
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => updateFilter('query', e.target.value)}
                            placeholder={t('searchAlerts')}
                            aria-label={t('searchAlerts')}
                            className="w-full md:w-64 pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => updateFilter('status', e.target.value)}
                        className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                        <option value="all">{t('allStatuses')}</option>
                        <option value="new">{t('statusNew')}</option>
                        <option value="investigating">{t('statusInvestigating')}</option>
                        <option value="resolved">{t('statusResolved')}</option>
                    </select>
                    <select
                        value={severityFilter}
                        onChange={(e) => updateFilter('severity', e.target.value)}
                        className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                        <option value="all">{t('allSeverities')}</option>
                        <option value="critical">{t('severityCritical')}</option>
                        <option value="high">{t('severityHigh')}</option>
                        <option value="medium">{t('severityMedium')}</option>
                        <option value="low">{t('severityLow')}</option>
                    </select>
                </div>
            </div>
            {savedViews.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                    {savedViews.map(view => (
                        <div key={view.id} className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200">
                            <button onClick={() => applyView(view)} className="font-bold">{view.name}</button>
                            <button onClick={() => deleteView(view.id)} aria-label="Delete view" className="text-slate-400 hover:text-red-500">x</button>
                        </div>
                    ))}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{t('statusNew')}</p>
                        <h3 className="text-2xl font-bold text-red-500">{statusCounts.new}</h3>
                    </div>
                    <AlertTriangle className="w-8 h-8 text-red-500/20" />
                </Card>
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{t('statusInvestigating')}</p>
                        <h3 className="text-2xl font-bold text-blue-500">{statusCounts.investigating}</h3>
                    </div>
                    <Search className="w-8 h-8 text-blue-500/20" />
                </Card>
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{t('statusResolved')}</p>
                        <h3 className="text-2xl font-bold text-emerald-500">{statusCounts.resolved}</h3>
                    </div>
                    <CheckCircle className="w-8 h-8 text-emerald-500/20" />
                </Card>
            </div>

            <Card className="p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                        <h3 className="font-bold text-slate-800 dark:text-white">{t('outboxTitle')}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{t('outboxDesc')}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                        {Object.entries(mergedOutboxSummary as Record<string, number>).map(([status, count]) => (
                            <span
                                key={status}
                                className={`px-2 py-1 rounded-full font-bold ${outboxStatusStyles[status] || 'bg-slate-200 text-slate-600'}`}
                            >
                                {outboxStatusLabels[status] || status}: {count}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="mt-4 space-y-3 text-xs">
                    {recentOutbox.length === 0 && (
                        <div className="text-slate-400">{t('outboxNone')}</div>
                    )}
                    {recentOutbox.map((entry: OutboxEntry) => (
                        <div
                            key={entry.id}
                            className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"
                        >
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`px-2 py-1 rounded-full font-bold ${outboxStatusStyles[entry.status] || 'bg-slate-200 text-slate-600'}`}>
                                        {outboxStatusLabels[entry.status] || entry.status}
                                    </span>
                                    <span className="uppercase text-[10px] text-slate-400">{entry.channel || '-'}</span>
                                    <span className="text-[11px] text-slate-500">alert {entry.alertId || '-'}</span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {t('outboxAttempts')}: {entry.attemptCount} · {t('outboxUpdated')}: {formatDateTime(entry.updatedAt || entry.createdAt)}
                                </div>
                            </div>
                            {entry.lastError && (
                                <div className="mt-2 text-[11px] text-red-500">{entry.lastError}</div>
                            )}
                        </div>
                    ))}
                </div>
            </Card>
            <Card className="overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold sticky top-0">
                        <tr>
                            <th className="px-6 py-4">{t('alertSummary')}</th>
                            {columnPrefs.device && <th className="px-6 py-4">{t('deviceContext')}</th>}
                            {columnPrefs.severity && <th className="px-6 py-4">{t('severityFilter')}</th>}
                            {columnPrefs.status && <th className="px-6 py-4">{t('statusFilter')}</th>}
                            {columnPrefs.sla && <th className="px-6 py-4">{t('slaLabel')}</th>}
                            {columnPrefs.occurrences && <th className="px-6 py-4">{t('occurrences')}</th>}
                            {columnPrefs.assigned && <th className="px-6 py-4">{t('assigned')}</th>}
                            <th className="px-6 py-4 text-right">{t('alertActions')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {sortedAlerts.length === 0 && (
                            <tr>
                                <td colSpan={visibleColumnCount} className="px-6 py-6 text-center text-sm text-slate-400">
                                    {t('noAlerts')}
                                </td>
                            </tr>
                        )}
                        {sortedAlerts.map((alert: any) => {
                            const slaInfo = getSlaInfo(alert, t);
                            const slaProgress = getSlaProgress(alert);
                            return (
                                <tr
                                    key={alert.id}
                                    onClick={() => onSelectAlert(alert)}
                                    className="hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer"
                                >
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-sm dark:text-white">{alert.type}</div>
                                        <div className="text-xs text-slate-500">{maskValue(alert.hostname)} - Score {alert.score || 0} - {alert.timestamp}</div>
                                        <div className="text-[10px] text-slate-400 max-w-[260px] truncate">{alert.details}</div>
                                    </td>
                                    {columnPrefs.device && (
                                        <td className="px-6 py-4">
                                            <div className="text-sm font-bold text-slate-700 dark:text-white">{maskValue(alert.device?.hostname || alert.hostname)}</div>
                                            <div className="text-[10px] text-slate-400 uppercase tracking-wide">{maskValue(alert.device?.user || '-')}</div>
                                        </td>
                                    )}
                                    {columnPrefs.severity && (
                                        <td className="px-6 py-4">
                                            <Badge severity={alert.severity} label={severityLabels[alert.severity] || alert.severity} />
                                        </td>
                                    )}
                                    {columnPrefs.status && (
                                        <td className="px-6 py-4">
                                            <Badge severity={alert.status} label={statusLabels[alert.status]} />
                                        </td>
                                    )}
                                    {columnPrefs.sla && (
                                        <td className="px-6 py-4 text-xs">
                                            <div className="space-y-1 min-w-[140px]">
                                                <span className={`font-bold ${slaInfo.isOverdue ? 'text-red-500' : 'text-slate-600 dark:text-slate-300'}`}>{slaInfo.label}</span>
                                                {slaProgress !== null && (
                                                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                        <div
                                                            className={`h-1.5 ${slaInfo.isOverdue ? 'bg-red-500' : slaProgress > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                                            style={{ width: `${Math.min(100, slaProgress)}%` }}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    )}
                                    {columnPrefs.occurrences && (
                                        <td className="px-6 py-4 text-xs">
                                            <div className="font-bold text-slate-700 dark:text-slate-200">{alert.occurrenceCount - 1}</div>
                                            <div className="text-[10px] text-slate-400">{formatDateTime(alert.lastOccurrenceAt)}</div>
                                        </td>
                                    )}
                                    {columnPrefs.assigned && (
                                        <td className="px-6 py-4 text-xs text-slate-500" onClick={(e) => e.stopPropagation()}>
                                            <select
                                                value={alert.assignedTo || ''}
                                                onChange={(e) => {
                                                    e.stopPropagation();
                                                    onAssignAlert(alert.id, e.target.value || undefined);
                                                }}
                                                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                                            >
                                                <option value="">{t('unassigned')}</option>
                                                {analysts.map((analyst: AnalystOption) => (
                                                    <option key={analyst.id} value={analyst.name}>{analyst.name}</option>
                                                ))}
                                            </select>
                                        </td>
                                    )}
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={(e) => handleRowAction(e, () => onSelectAlert(alert))}
                                                className="px-2 py-1 rounded-md text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600"
                                            >
                                                {t('view')}
                                            </button>
                                            {currentUser?.name && alert.assignedTo !== currentUser.name && (
                                                <button
                                                    onClick={(e) => handleRowAction(e, () => onAssignAlert(alert.id, currentUser.name))}
                                                    className="px-2 py-1 rounded-md text-xs font-bold bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
                                                >
                                                    {t('assignToMe')}
                                                </button>
                                            )}
                                            {alert.status === 'new' && (
                                                <button
                                                    onClick={(e) => handleRowAction(e, () => onUpdateAlertStatus(alert.id, 'investigating'))}
                                                    className="px-2 py-1 rounded-md text-xs font-bold bg-blue-100 text-blue-700 hover:bg-blue-200"
                                                >
                                                    {t('investigate')}
                                                </button>

                                            )}

                                            {alert.status === 'investigating' && (

                                                <button

                                                    onClick={(e) => handleRowAction(e, () => onUpdateAlertStatus(alert.id, 'resolved'))}
                                                    className="px-2 py-1 rounded-md text-xs font-bold bg-emerald-100 text-emerald-700 hover:bg-emerald-200"

                                                >

                                                    {t('resolve')}

                                                </button>

                                            )}

                                        </div>

                                    </td>

                                </tr>

                            );

                        })}

                    </tbody>

                </table>

            </Card>

        </div>

    );

};
