import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle, AlertOctagon, CheckCircle, Clock } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { toCsvCell } from '../utils/exports';
import { formatDateTime } from '../utils/formatters';
import { apiGet } from '../services/api';
// import { USE_MOCKS } from '../services/mockBackend';
import { Alert, Device, ReportRange } from '../types';

export const Reports = ({ alerts, devices, t, orgName, maskValue, onAuditExport, lastUpdatedAt, onRefresh, isRefreshing }: any) => {
    const [range, setRange] = useState<ReportRange>('30d');
    const [includeAlerts, setIncludeAlerts] = useState(true);
    const [includeAttendance, setIncludeAttendance] = useState(true);
    const [includeDevices, setIncludeDevices] = useState(true);
    const [cloudResults, setCloudResults] = useState<{ name: string; bytes: number }[]>([]);
    const [cloudLoading, setCloudLoading] = useState(false);

    const windowMinutes = useMemo(() => {
        if (range === '7d') return 7 * 24 * 60;
        if (range === '90d') return 90 * 24 * 60;
        return 30 * 24 * 60;
    }, [range]);

    const formatCloudBytes = useCallback((value: number) => {
        const numeric = Number(value || 0);
        return `${(numeric / 1e6).toFixed(1)} MB`;
    }, []);

    const maxCloudBytes = useMemo(() => {
        if (!cloudResults.length) return 1;
        return Math.max(1, ...cloudResults.map((row) => Number(row.bytes || 0)));
    }, [cloudResults]);

    useEffect(() => {
        let mounted = true;
        const loadCloud = async () => {
            if (import.meta.env.VITE_USE_MOCKS === 'true') {
                const mock = [
                    { name: 'Google Drive', bytes: 420 * 1024 * 1024 },
                    { name: 'Dropbox', bytes: 210 * 1024 * 1024 },
                    { name: 'OneDrive', bytes: 80 * 1024 * 1024 }
                ];
                if (mounted) setCloudResults(mock);
                return;
            }
            setCloudLoading(true);
            try {
                const response = await apiGet(`/api/reports/cloud?windowMinutes=${windowMinutes}&limit=5`);
                const rows = Array.isArray(response?.results) ? response.results : [];
                if (mounted) {
                    setCloudResults(rows.map((row: any) => ({
                        name: row.name,
                        bytes: Number(row.bytes || 0)
                    })));
                }
            } catch {
                if (mounted) setCloudResults([]);
            } finally {
                if (mounted) setCloudLoading(false);
            }
        };
        loadCloud();
        return () => { mounted = false; };
    }, [windowMinutes]);

    const summary = useMemo(() => {
        const totalAlerts = alerts.length;
        const criticalAlerts = alerts.filter((a: Alert) => ['critical', 'high'].includes(a.severity)).length;
        const resolvedAlerts = alerts.filter((a: Alert) => a.status === 'resolved').length;
        const slaCompliance = totalAlerts ? Math.round((resolvedAlerts / totalAlerts) * 100) : 0;
        const lateArrivals = devices.filter((d: Device) => d.attendanceStatus?.isLate).length;
        const lunchExtended = devices.filter((d: Device) => d.attendanceStatus?.isLunchExtended).length;
        return { totalAlerts, criticalAlerts, slaCompliance, lateArrivals, lunchExtended };
    }, [alerts, devices]);

    const reportRows = useMemo(() => devices.map((device: Device) => {
        const deviceAlerts = alerts.filter((a: Alert) => a.deviceId === device.id);
        const critical = deviceAlerts.filter((a: Alert) => ['critical', 'high'].includes(a.severity)).length;
        return {
            hostname: maskValue(device.hostname),
            user: maskValue(device.user),
            alerts: deviceAlerts.length,
            critical,
            riskScore: device.riskScore,
            bytesSentMb: (device.bytesSentTotal / 1e6).toFixed(1),
            late: device.attendanceStatus?.isLate ? t('yes') : t('no'),
            lunchExtended: device.attendanceStatus?.isLunchExtended ? t('yes') : t('no')
        };
    }), [alerts, devices, t, maskValue]);

    const columns = useMemo(() => {
        const base = [
            { key: 'hostname', label: 'Host', include: true },
            { key: 'user', label: t('userHeader'), include: true },
            { key: 'alerts', label: t('reportAlerts'), include: includeAlerts },
            { key: 'critical', label: t('severityCritical'), include: includeAlerts },
            { key: 'riskScore', label: t('risk'), include: includeDevices },
            { key: 'bytesSentMb', label: 'Subida MB', include: includeDevices },
            { key: 'late', label: t('lateArrival'), include: includeAttendance },
            { key: 'lunchExtended', label: t('extLunch'), include: includeAttendance }
        ];
        return base.filter(col => col.include);
    }, [includeAlerts, includeAttendance, includeDevices, t]);

    const exportCsv = () => {
        const header = columns.map(col => toCsvCell(col.label)).join(',');
        const rows = reportRows.map((row: any) => columns.map(col => toCsvCell(row[col.key] ?? '')).join(','));
        const csv = [header, ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `secureguard-report-${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        if (onAuditExport) onAuditExport('report_export_csv', `count=${reportRows.length}`);
    };

    const exportPdf = () => {
        const generatedAt = new Date().toLocaleString();
        const tableRows = reportRows.map((row: any) => `
            <tr>
                ${columns.map(col => `<td style="padding:6px 8px; border-bottom:1px solid #e2e8f0;">${row[col.key] ?? ''}</td>`).join('')}
            </tr>
        `).join('');

        const html = `
            <html>
            <head>
                <title>${t('reportsOverview')}</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
                    h1 { font-size: 20px; margin-bottom: 4px; }
                    .meta { font-size: 12px; color: #64748b; margin-bottom: 16px; }
                    table { width: 100%; border-collapse: collapse; font-size: 12px; }
                    th { text-align: left; padding: 8px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
                </style>
            </head>
            <body>
                <h1>${t('reportsOverview')} - ${orgName}</h1>
                <div class="meta">${t('reportRange')}: ${range} - ${t('reportGenerated')}: ${generatedAt}</div>
                <table>
                    <thead>
                        <tr>${columns.map(col => `<th>${col.label}</th>`).join('')}</tr>
                    </thead>
                    <tbody>
                        ${tableRows}
                    </tbody>
                </table>
            </body>
            </html>
        `;
        const win = window.open('', '_blank');
        if (!win) return;
        win.document.write(html);
        win.document.close();
        win.focus();
        win.print();
        if (onAuditExport) onAuditExport('report_export_pdf', `count=${reportRows.length}`);
    };

    const lastUpdatedLabel = lastUpdatedAt ? formatDateTime(lastUpdatedAt) : '-';

    return (
        <div className="flex flex-col gap-6 h-full animate-fadeIn pb-10">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold dark:text-white">{t('reportsOverview')}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{orgName}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                        <span className="uppercase tracking-wide text-[10px] text-slate-400">{t('lastUpdated')}</span>
                        <span className="font-semibold text-slate-600 dark:text-slate-200">{lastUpdatedLabel}</span>
                    </div>
                    <button
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                        {t('refreshNow')}
                    </button>
                    <div className="flex items-center gap-2">
                        <label>{t('reportRange')}</label>
                        <select
                            value={range}
                            onChange={(e) => setRange(e.target.value as ReportRange)}
                            className="border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-sm bg-white dark:bg-slate-800"
                        >
                            <option value="7d">{'7 días'}</option>
                            <option value="30d">{'30 días'}</option>
                            <option value="90d">{'90 días'}</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">Alertas Totales</p>
                        <h3 className="text-2xl font-bold text-red-500">{summary.totalAlerts}</h3>
                    </div>
                    <AlertTriangle className="w-8 h-8 text-red-500/20" />
                </Card>
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{'Críticas/Altas'}</p>
                        <h3 className="text-2xl font-bold text-amber-500">{summary.criticalAlerts}</h3>
                    </div>
                    <AlertOctagon className="w-8 h-8 text-amber-500/20" />
                </Card>
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">SLA %</p>
                        <h3 className="text-2xl font-bold text-emerald-500">{summary.slaCompliance}%</h3>
                    </div>
                    <CheckCircle className="w-8 h-8 text-emerald-500/20" />
                </Card>
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{t('lateArrival')}</p>
                        <h3 className="text-2xl font-bold text-indigo-500">{summary.lateArrivals}</h3>
                    </div>
                    <Clock className="w-8 h-8 text-indigo-500/20" />
                </Card>
            </div>

            <Card className="p-6">
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                        <h3 className="font-bold text-slate-800 dark:text-white">{t('cloudReportTitle')}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{t('cloudReportDesc')}</p>
                    </div>
                    <span className="text-[10px] text-slate-400">{t('reportRange')}: {range}</span>
                </div>
                <div className="space-y-3">
                    {cloudLoading && (
                        <p className="text-xs text-slate-400">{t('loading')}</p>
                    )}
                    {!cloudLoading && cloudResults.length === 0 && (
                        <p className="text-xs text-slate-400">{t('cloudReportEmpty')}</p>
                    )}
                    {!cloudLoading && cloudResults.map((row) => {
                        const width = Math.round((Number(row.bytes || 0) / maxCloudBytes) * 100);
                        return (
                            <div key={row.name} className="flex flex-col gap-1">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-700 dark:text-slate-200">{row.name}</span>
                                    <span className="text-slate-500 dark:text-slate-400">{formatCloudBytes(row.bytes)}</span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                    <div className="h-full bg-indigo-500/70" style={{ width: `${width}%` }}></div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </Card>

            <Card className="p-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span className="font-bold text-slate-700 dark:text-slate-200">{t('reportTypes')}</span>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={includeAlerts} onChange={(e) => setIncludeAlerts(e.target.checked)} />
                            {t('reportAlerts')}
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={includeAttendance} onChange={(e) => setIncludeAttendance(e.target.checked)} />
                            {t('reportAttendance')}
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={includeDevices} onChange={(e) => setIncludeDevices(e.target.checked)} />
                            {t('reportDevices')}
                        </label>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={exportCsv} className="px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-200">{t('exportCsv')}</button>
                        <button onClick={exportPdf} className="px-3 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700">{t('exportPdf')}</button>
                    </div>
                </div>
            </Card>

            <Card className="overflow-hidden flex-1">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold">
                        <tr>
                            {columns.map(col => (
                                <th key={col.key} className="px-6 py-4">{col.label}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {reportRows.map((row: any, idx) => (
                            <tr key={`${row.hostname}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                {columns.map(col => (
                                    <td key={col.key} className="px-6 py-3 text-xs text-slate-600 dark:text-slate-200">{row[col.key]}</td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    );
};
