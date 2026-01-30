import React, { useState, useEffect } from 'react';
import { AlertTriangle, X, Search, CheckCircle } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { toCsvCell } from '../../utils/exports';
import { formatDateTime, formatIso, getSlaInfo, getSlaProgress, formatTime } from '../../utils/formatters';
import { clampConfidence } from '../../utils/formatters';
import { Alert, AlertStatus, Device, AnalystOption, TelemetryEntry, OutboxEntry, ProcessInfo, NetworkConn } from '../../types';

interface AlertDetailPanelProps {
    alert: Alert | null;
    device: Device | null;
    t: (key: string) => string;
    analysts: AnalystOption[];
    telemetry: TelemetryEntry[];
    isTelemetryLoading: boolean;
    outboxEntries: OutboxEntry[];
    onRetryOutbox?: (id: string) => void;
    onAssignAlert: (id: string, analyst?: string) => void;
    onUpdateAlertStatus: (id: string, status: AlertStatus) => void;
    onClose: () => void;
    onOpenDevice?: (device: Device) => void;
    currentUser: any;
    maskValue: (val?: string) => string;
    onAuditExport?: (type: string, details: string) => void;
    isTeamsConnected?: boolean;
    onShareToTeams?: (alertId: string) => void;
}

export const AlertDetailPanel = ({
    alert,
    device,
    t,
    analysts,
    telemetry,
    isTelemetryLoading,
    outboxEntries,
    onRetryOutbox,
    onAssignAlert,
    onUpdateAlertStatus,
    onClose,
    onOpenDevice,
    currentUser,
    maskValue,
    onAuditExport,
    isTeamsConnected,
    onShareToTeams
}: AlertDetailPanelProps) => {
    const [activeTab, setActiveTab] = useState<'summary' | 'device' | 'evidence'>('summary');

    useEffect(() => {
        setActiveTab('summary');
    }, [alert?.id]);

    if (!alert) return null;

    const titleId = `alert-title-${alert.id}`;
    const descId = `alert-desc-${alert.id}`;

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

    const confidence = Math.max(0, Math.min(100, alert.aiConfidence || 0));
    const slaInfo = getSlaInfo(alert, t);
    const slaProgress = getSlaProgress(alert);
    const telemetryEntries: TelemetryEntry[] = Array.isArray(telemetry) ? telemetry : [];
    const latestTelemetry = telemetryEntries[0];
    const evidenceProcesses = (latestTelemetry?.topProcesses?.length ? latestTelemetry.topProcesses : device?.recentActivity) || []; // Fallback to recentActivity if topProcesses missing on device
    // Note: device interface doesn't strictly have topProcesses/connections on root, check if they map to recentActivity or other fields.
    // Assuming matching structure or mapping is done in parent.
    // Actually, looking at previous code: device?.topProcesses || [] was used.
    // But Device interface I updated has recentActivity, fileLogs etc.
    // I will cast to any for device properties that might be dynamic/missing in strict type but present in runtime object from API.
    const deviceAny = device as any;
    const evidenceProcs = (latestTelemetry?.topProcesses?.length ? latestTelemetry.topProcesses : deviceAny?.topProcesses) || [];
    const evidenceConns = (latestTelemetry?.connections?.length ? latestTelemetry.connections : deviceAny?.connections) || [];
    const evidenceTagsList = (latestTelemetry?.activityTags?.length ? latestTelemetry.activityTags : device?.tags) || [];
    const evidenceFilesList = (latestTelemetry?.recentWorkFiles?.length ? latestTelemetry.recentWorkFiles : deviceAny?.recentWorkFiles) || [];

    const formatMb = (value: number) => `${(Number(value || 0) / 1e6).toFixed(1)} MB`;
    const qualityStats = latestTelemetry?.connectionStats || device?.connectionStats || null;
    const formatPercent = (value?: number | null) => (value === null || value === undefined ? '-' : `${Math.round(value * 100)}%`);

    const alertOutbox = Array.isArray(outboxEntries)
        ? outboxEntries
            .filter((entry: OutboxEntry) => entry.alertId === alert.id)
            .sort((a: OutboxEntry, b: OutboxEntry) => (b.updatedAt || 0) - (a.updatedAt || 0))
            .slice(0, 5)
        : [];
    const canRetryOutbox = !!onRetryOutbox && ['ADMIN', 'ANALYST', 'SUPERADMIN'].includes(currentUser?.role);

    const exportEvidenceCsv = () => {
        const rows: string[] = [];
        const pushRow = (section: string, item: string, details: string) => {
            rows.push([section, item, details].map(toCsvCell).join(','));
        };
        const hostname = maskValue(device?.hostname || alert.hostname);
        const userName = maskValue(device?.user || '-');
        const ipValue = maskValue(device?.ip || '-');
        const osValue = device?.os || '-';
        // deviceAny.agentVersion to allow property if not in strict Device interface yet
        const agentValue = deviceAny?.agentVersion || '-';

        pushRow('alert', 'id', alert.id);
        pushRow('alert', 'type', alert.type);
        pushRow('alert', 'severity', alert.severity);
        pushRow('alert', 'status', alert.status);
        pushRow('alert', 'score', `${(alert.score || 0) - 0}`);
        pushRow('alert', 'createdAt', alert.createdAt || '');
        pushRow('alert', 'assignedTo', alert.assignedTo || '');
        pushRow('alert', 'occurrenceCount', `${(alert.occurrenceCount || 1) - 1}`);
        pushRow('alert', 'lastOccurrenceAt', alert.lastOccurrenceAt ? formatIso(alert.lastOccurrenceAt) : '');
        pushRow('device', 'hostname', hostname);
        pushRow('device', 'user', userName);
        pushRow('device', 'ip', ipValue);
        pushRow('device', 'os', osValue);
        pushRow('device', 'agent', agentValue);

        // deviceAny.riskFactors
        if (deviceAny?.riskFactors?.length) {
            deviceAny.riskFactors.forEach((factor: string) => pushRow('risk_factor', factor, ''));
        }

        if (latestTelemetry) {
            pushRow('snapshot', 'uploadDelta', formatMb(latestTelemetry.bytesSentDelta));
            pushRow('snapshot', 'downloadDelta', formatMb(latestTelemetry.bytesRecvDelta));
            pushRow('snapshot', 'processCount', `${latestTelemetry.topProcesses.length}`);
            pushRow('snapshot', 'connectionCount', `${latestTelemetry.connections.length}`);
            if (qualityStats) {
                pushRow('snapshot', 'estatsCoverage', formatPercent(qualityStats.estatsCoverage));
                pushRow('snapshot', 'dnsCoverage', formatPercent(qualityStats.dnsCoverage));
                pushRow('snapshot', 'estimatedConnections', `${qualityStats.estimated ?? 0}/${qualityStats.total ?? 0}`);
            }
        } else {
            pushRow('snapshot', 'status', t('telemetryEmpty'));
        }

        evidenceTagsList.forEach((tag: string) => pushRow('tag', tag, ''));
        evidenceFilesList.forEach((file: string) => pushRow('file', maskValue(file), ''));

        evidenceProcs.forEach((process: ProcessInfo) => {
            const memLabel = process.workingSet ? formatMb(process.workingSet) : '-';
            const detail = `pid=${process.pid} sent=${formatMb(process.bytesSent)} recv=${formatMb(process.bytesRecv)} mem=${memLabel} suspicious=${process.isSuspicious ? 'yes' : 'no'}`;
            pushRow('process', process.name, detail);
        });

        evidenceConns.forEach((conn: NetworkConn) => {
            const procLabel = conn.processName ? `${conn.processName}${conn.pid ? ` (${conn.pid})` : ''}` : '-';
            const confidenceValue = clampConfidence(conn.confidence ?? conn.dataConfidence, conn.isEstimated ? 0.2 : 1);
            const detail = `${maskValue(conn.remoteIp)}:${conn.port} sent=${formatMb(conn.bytesSent)} recv=${formatMb(conn.bytesRecv)} new=${conn.isNew ? 'yes' : 'no'} proc=${procLabel} confidence=${Math.round(confidenceValue * 100)}% estimated=${conn.isEstimated ? 'yes' : 'no'}`;
            pushRow('connection', maskValue(conn.domain), detail);
        });

        telemetryEntries.forEach((entry: TelemetryEntry) => {
            const detail = `sent=${formatMb(entry.bytesSentDelta)} recv=${formatMb(entry.bytesRecvDelta)} processes=${entry.topProcesses.length} connections=${entry.connections.length}`;
            pushRow('timeline', formatIso(entry.ts), detail);
        });

        const header = ['section', 'item', 'details'].map(toCsvCell).join(',');
        const csv = [header, ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `secureguard-evidence-${alert.id}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        if (onAuditExport) onAuditExport('evidence_export_csv', `alert=${alert.id}`);
    };

    const exportEvidencePdf = () => {
        const hostname = maskValue(device?.hostname || alert.hostname);
        const userName = maskValue(device?.user || '-');
        const ipValue = maskValue(device?.ip || '-');
        const osValue = device?.os || '-';
        const agentValue = deviceAny?.agentVersion || '-';
        const escapeHtml = (value: unknown) => `${value ?? ''}`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const yesLabel = t('yes');
        const noLabel = t('no');

        const riskList = deviceAny?.riskFactors?.length
            ? `<ul>${deviceAny.riskFactors.map((factor: string) => `<li>${escapeHtml(factor)}</li>`).join('')}</ul>`
            : `<p>${t('evidenceEmpty')}</p>`;

        const tagList = evidenceTagsList.length
            ? `<ul>${evidenceTagsList.map((tag: string) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>`
            : `<p>${t('evidenceEmpty')}</p>`;

        const fileList = evidenceFilesList.length
            ? `<ul>${evidenceFilesList.map((file: string) => `<li>${escapeHtml(maskValue(file))}</li>`).join('')}</ul>`
            : `<p>${t('evidenceEmpty')}</p>`;

        const processRows = evidenceProcs.length
            ? evidenceProcs.map((process: ProcessInfo) => `
                <tr>
                    <td>${escapeHtml(process.name)}</td>
                    <td>${process.pid}</td>
                    <td>${escapeHtml(formatMb(process.bytesSent))}</td>
                    <td>${escapeHtml(formatMb(process.bytesRecv))}</td>
                    <td>${escapeHtml(process.workingSet ? formatMb(process.workingSet) : '-')}</td>
                    <td>${process.isSuspicious ? yesLabel : noLabel}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="6">${t('evidenceEmpty')}</td></tr>`;

        const connectionRows = evidenceConns.length
            ? evidenceConns.map((conn: NetworkConn) => {
                const confidenceValue = clampConfidence(conn.confidence ?? conn.dataConfidence, conn.isEstimated ? 0.2 : 1);
                const confidenceLabel = `${Math.round(confidenceValue * 100)}%`;
                return `
                <tr>
                    <td>${escapeHtml(maskValue(conn.domain))}</td>
                    <td>${escapeHtml(maskValue(conn.remoteIp))}</td>
                    <td>${conn.port}</td>
                    <td>${escapeHtml(conn.processName || '-')}</td>
                    <td>${conn.pid || '-'}</td>
                    <td>${escapeHtml(formatMb(conn.bytesSent))}</td>
                    <td>${escapeHtml(formatMb(conn.bytesRecv))}</td>
                    <td>${conn.isNew ? yesLabel : noLabel}</td>
                    <td>${confidenceLabel}</td>
                    <td>${conn.isEstimated ? yesLabel : noLabel}</td>
                </tr>
            `;
            }).join('')
            : `<tr><td colspan="10">${t('evidenceEmpty')}</td></tr>`;

        const timelineRows = telemetryEntries.length
            ? telemetryEntries.map((entry: TelemetryEntry) => `
                <tr>
                    <td>${escapeHtml(formatTime(entry.ts, { hour: '2-digit', minute: '2-digit' }))}</td>
                    <td>${escapeHtml(formatMb(entry.bytesSentDelta))}</td>
                    <td>${escapeHtml(formatMb(entry.bytesRecvDelta))}</td>
                    <td>${entry.topProcesses.length}</td>
                    <td>${entry.connections.length}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="5">${t('telemetryEmpty')}</td></tr>`;

        const qualityHtml = qualityStats ? `
            <div><strong>${t('estatsCoverage')}:</strong> ${escapeHtml(formatPercent(qualityStats.estatsCoverage))}</div>
            <div><strong>${t('dnsCoverage')}:</strong> ${escapeHtml(formatPercent(qualityStats.dnsCoverage))}</div>
            <div><strong>${t('estimatedConnections')}:</strong> ${escapeHtml(`${qualityStats.estimated ?? 0}/${qualityStats.total ?? 0}`)}</div>
        ` : '';
        const snapshotHtml = latestTelemetry ? `
            <div class="grid">
                <div><strong>${t('uploadDelta')}:</strong> ${escapeHtml(formatMb(latestTelemetry.bytesSentDelta))}</div>
                <div><strong>${t('downloadDelta')}:</strong> ${escapeHtml(formatMb(latestTelemetry.bytesRecvDelta))}</div>
                <div><strong>${t('processCount')}:</strong> ${latestTelemetry.topProcesses.length}</div>
                <div><strong>${t('connectionCount')}:</strong> ${latestTelemetry.connections.length}</div>
                ${qualityHtml}
            </div>
        ` : `<p>${t('telemetryEmpty')}</p>`;

        const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${t('evidence')} - ${alert.id}</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
      h1 { font-size: 20px; margin-bottom: 8px; }
      h2 { font-size: 14px; margin: 18px 0 8px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
      th { background: #f8fafc; }
      .meta { color: #64748b; font-size: 12px; margin-bottom: 12px; }
      .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; font-size: 12px; }
      ul { margin: 6px 0 0 18px; padding: 0; }
      li { margin-bottom: 4px; }
    </style>
  </head>
  <body>
    <h1>${t('evidence')}</h1>
    <div class="meta">${escapeHtml(alert.type)} - ${escapeHtml(alert.severity)} - ${escapeHtml(alert.status)}</div>

    <h2>${t('alertSummary')}</h2>
    <table>
      <tr><th>ID</th><td>${escapeHtml(alert.id)}</td></tr>
      <tr><th>Score</th><td>${escapeHtml((alert.score || 0) - 0)}</td></tr>
      <tr><th>${t('assigned')}</th><td>${escapeHtml(alert.assignedTo || '-')}</td></tr>
      <tr><th>Creado</th><td>${escapeHtml(alert.createdAt || '-')}</td></tr>
      <tr><th>${t('occurrences')}</th><td>${escapeHtml((alert.occurrenceCount || 1) - 1)}</td></tr>
      <tr><th>${t('lastOccurrence')}</th><td>${escapeHtml(alert.lastOccurrenceAt ? formatDateTime(alert.lastOccurrenceAt) : '-')}</td></tr>
    </table>

    <h2>${t('deviceContext')}</h2>
    <table>
      <tr><th>Host</th><td>${escapeHtml(hostname)}</td></tr>
      <tr><th>${t('userHeader')}</th><td>${escapeHtml(userName)}</td></tr>
      <tr><th>IP</th><td>${escapeHtml(ipValue)}</td></tr>
      <tr><th>OS</th><td>${escapeHtml(osValue)}</td></tr>
      <tr><th>Agente</th><td>${escapeHtml(agentValue)}</td></tr>
    </table>

    <h2>${t('latestSnapshot')}</h2>
    ${snapshotHtml}

    <h2>${t('scoreBreakdown')}</h2>
    ${riskList}

    <h2>${t('activityTags')}</h2>
    ${tagList}

    <h2>${t('recentFiles')}</h2>
    ${fileList}

    <h2>${t('processes')}</h2>
    <table>
      <thead>
        <tr><th>Proceso</th><th>PID</th><th>${t('uploadDelta')}</th><th>${t('downloadDelta')}</th><th>Mem</th><th>${t('suspicious')}</th></tr>
      </thead>
      <tbody>
        ${processRows}
      </tbody>
    </table>

    <h2>${t('connections')}</h2>
    <table>
      <thead>
        <tr><th>Destino</th><th>IP</th><th>Puerto</th><th>Proceso</th><th>PID</th><th>${t('uploadDelta')}</th><th>${t('downloadDelta')}</th><th>${t('new')}</th><th>${t('connectionConfidence')}</th><th>${t('estimated')}</th></tr>
      </thead>
      <tbody>
        ${connectionRows}
      </tbody>
    </table>

    <h2>${t('telemetryTimeline')}</h2>
    <table>
      <thead>
        <tr><th>Hora</th><th>${t('uploadDelta')}</th><th>${t('downloadDelta')}</th><th>${t('processCount')}</th><th>${t('connectionCount')}</th></tr>
      </thead>
      <tbody>
        ${timelineRows}
      </tbody>
    </table>
  </body>
</html>`;

        const win = window.open('', '_blank');
        if (!win) return;
        win.document.write(html);
        win.document.close();
        win.focus();
        win.print();
        if (onAuditExport) onAuditExport('evidence_export_pdf', `alert=${alert.id}`);
    };

    return (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 flex justify-end no-print" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descId}
                className="w-full md:w-[540px] bg-white dark:bg-slate-800 h-full shadow-2xl overflow-y-auto animate-slideInRight border-l dark:border-slate-700"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-6 border-b dark:border-slate-700 flex justify-between items-start bg-slate-50 dark:bg-slate-900">
                    <div>
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-full ${alert.severity === 'high' || alert.severity === 'critical' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 id={titleId} className="font-bold text-lg dark:text-white">{alert.type}</h3>
                                <p id={descId} className="text-xs text-slate-500">{maskValue(alert.hostname)} - {alert.timestamp}</p>
                            </div>
                        </div>
                        <div className="flex gap-2 mt-3">
                            <Badge severity={alert.severity} label={severityLabels[alert.severity] || alert.severity} />
                            <Badge severity={alert.status} label={statusLabels[alert.status]} />
                        </div>
                    </div>
                    <button onClick={onClose} aria-label="Close alert detail"><X className="w-6 h-6" /></button>
                </div>

                <div className="p-6 space-y-6">
                    <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                        <button onClick={() => setActiveTab('summary')} className={`flex-1 py-1.5 text-xs font-bold rounded ${activeTab === 'summary' ? 'bg-white dark:bg-slate-600 shadow' : ''}`}>{t('alertSummary')}</button>
                        <button onClick={() => setActiveTab('device')} className={`flex-1 py-1.5 text-xs font-bold rounded ${activeTab === 'device' ? 'bg-white dark:bg-slate-600 shadow' : ''}`}>{t('deviceContext')}</button>
                        <button onClick={() => setActiveTab('evidence')} className={`flex-1 py-1.5 text-xs font-bold rounded ${activeTab === 'evidence' ? 'bg-white dark:bg-slate-600 shadow' : ''}`}>{t('evidence')}</button>
                    </div>

                    {activeTab === 'summary' && (
                        <div className="space-y-4">
                            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-sm text-slate-600 dark:text-slate-300">
                                {alert.details}
                            </div>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <p className="text-xs text-slate-500">Score</p>
                                    <p className="font-mono font-bold text-slate-800 dark:text-white">{alert.score || 0}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500">{t('slaLabel')}</p>
                                    <p className={`font-bold ${slaInfo.isOverdue ? 'text-red-500' : 'text-slate-800 dark:text-white'}`}>{slaInfo.label}</p>
                                    {slaProgress !== null && (
                                        <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                            <div
                                                className={`h-1.5 ${slaInfo.isOverdue ? 'bg-red-500' : slaProgress > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                                style={{ width: `${Math.min(100, slaProgress)}%` }}
                                            />
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500">{t('occurrences')}</p>
                                    <p className="font-mono font-bold text-slate-800 dark:text-white">{(alert.occurrenceCount || 1) - 1}</p>
                                    <p className="text-[10px] text-slate-400">{t('lastOccurrence')}: {alert.lastOccurrenceAt ? formatDateTime(alert.lastOccurrenceAt) : '-'}</p>
                                </div>
                                <div className="col-span-2">
                                    <p className="text-xs text-slate-500">{t('assignTo')}</p>
                                    <select
                                        value={alert.assignedTo || ''}
                                        onChange={(e) => onAssignAlert(alert.id, e.target.value || undefined)}
                                        className="mt-2 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                                    >
                                        <option value="">{t('unassigned')}</option>
                                        {analysts.map((analyst: AnalystOption) => (
                                            <option key={analyst.id} value={analyst.name}>{analyst.name}</option>
                                        ))}
                                    </select>
                                    {currentUser?.name && alert.assignedTo !== currentUser.name && (
                                        <button
                                            onClick={() => onAssignAlert(alert.id, currentUser.name)}
                                            className="mt-2 px-3 py-2 rounded-lg text-xs font-bold bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
                                        >
                                            {t('assignToMe')}
                                        </button>
                                    )}
                                </div>
                                <div className="col-span-2">
                                    <p className="text-xs text-slate-500">{t('aiConfidenceLabel')}</p>
                                    <div className="mt-2 h-2 rounded-full bg-slate-200 dark:bg-slate-700">
                                        <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${confidence}%` }}></div>
                                    </div>
                                    <p className="text-[10px] text-slate-400 mt-1">{confidence}%</p>
                                </div>
                            </div>

                            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                <div className="flex items-center justify-between mb-2">
                                    <div>
                                        <p className="text-xs text-slate-500">{t('outboxTitle')}</p>
                                        <p className="text-[10px] text-slate-400">{t('outboxDesc')}</p>
                                    </div>
                                    <span className="text-[10px] text-slate-400">{alertOutbox.length}</span>
                                </div>
                                {alertOutbox.length === 0 ? (
                                    <div className="text-xs text-slate-400">{t('outboxNone')}</div>
                                ) : (
                                    <div className="space-y-2">
                                        {alertOutbox.map((entry: OutboxEntry) => {
                                            const statusLabel = outboxStatusLabels[entry.status] || entry.status;
                                            const statusStyle = outboxStatusStyles[entry.status] || 'bg-slate-200 text-slate-600';
                                            const updatedLabel = entry.updatedAt ? formatDateTime(entry.updatedAt) : '-';
                                            const nextAttemptLabel = entry.nextAttemptAt ? formatDateTime(entry.nextAttemptAt) : null;
                                            const canRetry = canRetryOutbox && ['failed', 'retry'].includes(entry.status);
                                            return (
                                                <div key={entry.id} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60">
                                                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`px-2 py-1 rounded-full font-bold ${statusStyle}`}>{statusLabel}</span>
                                                            <span className="uppercase text-[10px] text-slate-400">{entry.channel || '-'}</span>
                                                            <span className="text-[10px] text-slate-500">{t('outboxAttempts')}: {entry.attemptCount}</span>
                                                        </div>
                                                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                                            {t('outboxUpdated')}: {updatedLabel}{nextAttemptLabel ? ` - ${t('outboxNextAttempt')}: ${nextAttemptLabel}` : ''}
                                                        </div>
                                                    </div>
                                                    {entry.lastError && (
                                                        <div className="mt-1 text-[10px] text-red-500">{entry.lastError}</div>
                                                    )}
                                                    {canRetry && onRetryOutbox && (
                                                        <button
                                                            onClick={() => onRetryOutbox(entry.id)}
                                                            className="mt-2 px-3 py-1.5 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-700 hover:bg-amber-200"
                                                        >
                                                            {t('outboxRetryAction')}
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-2">
                                {alert.status === 'new' && (
                                    <button onClick={() => onUpdateAlertStatus(alert.id, 'investigating')} className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-200 transition-colors flex items-center gap-1">
                                        <Search className="w-3 h-3" /> {t('investigate')}
                                    </button>
                                )}
                                {alert.status === 'investigating' && (
                                    <button onClick={() => onUpdateAlertStatus(alert.id, 'resolved')} className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-xs font-bold hover:bg-emerald-200 transition-colors flex items-center gap-1">
                                        <CheckCircle className="w-3 h-3" /> {t('resolve')}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === 'device' && (
                        <div className="space-y-4 text-sm">
                            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-xs text-slate-500">{t('deviceContext')}</p>
                                        <p className="font-bold text-slate-800 dark:text-white">{maskValue(device?.hostname || alert.hostname)}</p>
                                        <p className="text-xs text-slate-400">{maskValue(device?.user || '-')}</p>
                                    </div>
                                    {device && onOpenDevice && (
                                        <button onClick={() => onOpenDevice(device)} className="text-xs text-indigo-500 hover:underline">{t('view')}</button>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-3 mt-4">
                                    <div>
                                        <p className="text-xs text-slate-500">IP</p>
                                        <p className="font-mono font-bold dark:text-white">{maskValue(device?.ip || '-')}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">OS</p>
                                        <p className="font-mono font-bold dark:text-white">{device?.os || '-'}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Agente</p>
                                        <p className="font-mono font-bold dark:text-white">{deviceAny?.agentVersion || '-'}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Riesgo</p>
                                        <p className="font-mono font-bold text-red-500">{device?.riskScore ?? '-'}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'evidence' && (
                        <div className="space-y-4 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <p className="text-xs text-slate-500">{t('evidence')}</p>
                                    <p className="text-[10px] text-slate-400">{t('alertDetails')}</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        onClick={exportEvidenceCsv}
                                        className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                                    >
                                        {t('exportCsv')}
                                    </button>
                                    <button
                                        onClick={exportEvidencePdf}
                                        className="px-3 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                                    >
                                        {t('exportPdf')}
                                    </button>
                                </div>
                            </div>

                            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                <p className="text-xs text-slate-500 mb-2">{t('evidence')}</p>
                                {deviceAny?.riskFactors && deviceAny.riskFactors.length > 0 ? (
                                    <div className="space-y-1">
                                        {deviceAny.riskFactors.map((factor: string, i: number) => (
                                            <div key={i} className="text-red-500 flex items-center gap-2">
                                                <AlertTriangle className="w-3 h-3" /> {factor}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-400">{t('evidenceEmpty')}</p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                    <p className="text-xs text-slate-500 mb-2">{t('latestSnapshot')}</p>
                                    {isTelemetryLoading && (
                                        <p className="text-xs text-slate-400">{t('verifying')}</p>
                                    )}
                                    {!isTelemetryLoading && latestTelemetry ? (
                                        <div className="grid grid-cols-2 gap-3 text-xs">
                                            <div>
                                                <p className="text-[10px] text-slate-400">{t('uploadDelta')}</p>
                                                <p className="font-mono font-bold text-red-500">{formatMb(latestTelemetry.bytesSentDelta)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-slate-400">{t('downloadDelta')}</p>
                                                <p className="font-mono font-bold text-emerald-500">{formatMb(latestTelemetry.bytesRecvDelta)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-slate-400">{t('processCount')}</p>
                                                <p className="font-mono font-bold text-slate-700 dark:text-slate-200">{latestTelemetry.topProcesses.length}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-slate-400">{t('connectionCount')}</p>
                                                <p className="font-mono font-bold text-slate-700 dark:text-slate-200">{latestTelemetry.connections.length}</p>
                                            </div>
                                        </div>
                                    ) : null}
                                    {!isTelemetryLoading && !latestTelemetry && (
                                        <p className="text-xs text-slate-400">{t('telemetryEmpty')}</p>
                                    )}
                                </div>
                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                    <p className="text-xs text-slate-500 mb-2">{t('activityTags')}</p>
                                    {evidenceTagsList.length > 0 ? (
                                        <div className="flex flex-wrap gap-2">
                                            {evidenceTagsList.map((tag: string) => (
                                                <span key={tag} className="text-[10px] px-2 py-1 rounded-full bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-100">{tag}</span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-400">{t('evidenceEmpty')}</p>
                                    )}
                                    <p className="text-xs text-slate-500 mt-4 mb-2">{t('recentFiles')}</p>
                                    {evidenceFilesList.length > 0 ? (
                                        <div className="space-y-1">
                                            {evidenceFilesList.slice(0, 4).map((file: string, idx: number) => (
                                                <div key={`${file}-${idx}`} className="text-xs text-slate-600 dark:text-slate-300 truncate">{maskValue(file)}</div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-400">{t('evidenceEmpty')}</p>
                                    )}
                                </div>
                            </div>

                            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                <p className="text-xs text-slate-500 mb-2">{t('telemetryTimeline')}</p>
                                {isTelemetryLoading && (
                                    <p className="text-xs text-slate-400">{t('verifying')}</p>
                                )}
                                {!isTelemetryLoading && telemetryEntries.length > 0 ? (
                                    <div className="space-y-2">
                                        {telemetryEntries.slice(0, 6).map((entry: TelemetryEntry) => (
                                            <div key={entry.ts} className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs border-b border-slate-200 dark:border-slate-600 py-2">
                                                <span className="font-mono text-slate-500">{formatTime(entry.ts, { hour: '2-digit', minute: '2-digit' })}</span>
                                                <span className="text-red-500">{t('uploadDelta')} {formatMb(entry.bytesSentDelta)}</span>
                                                <span className="text-emerald-500">{t('downloadDelta')} {formatMb(entry.bytesRecvDelta)}</span>
                                                <span className="text-slate-500">{t('processCount')}: {entry.topProcesses.length}</span>
                                                <span className="text-slate-500">{t('connectionCount')}: {entry.connections.length}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : null}
                                {!isTelemetryLoading && telemetryEntries.length === 0 && (
                                    <p className="text-xs text-slate-400">{t('telemetryEmpty')}</p>
                                )}
                            </div>

                            {qualityStats && (
                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                    <p className="text-xs text-slate-500 mb-2">{t('dataQuality')}</p>
                                    <div className="grid grid-cols-3 gap-3 text-xs text-slate-600 dark:text-slate-300">
                                        <div>
                                            <p className="text-[10px] uppercase text-slate-400">{t('estatsCoverage')}</p>
                                            <p className="font-bold">{formatPercent(qualityStats.estatsCoverage)}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase text-slate-400">{t('dnsCoverage')}</p>
                                            <p className="font-bold">{formatPercent(qualityStats.dnsCoverage)}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase text-slate-400">{t('estimatedConnections')}</p>
                                            <p className="font-bold">{qualityStats.estimated ?? 0}/{qualityStats.total ?? 0}</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {evidenceProcs.length > 0 && (
                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                    <p className="text-xs text-slate-500 mb-2">{t('processes')}</p>
                                    {evidenceProcs.slice(0, 5).map((p: ProcessInfo) => {
                                        const sentLabel = p.bytesSent ? `${t('uploadDelta')} ${formatMb(p.bytesSent)}` : null;
                                        const recvLabel = p.bytesRecv ? `${t('downloadDelta')} ${formatMb(p.bytesRecv)}` : null;
                                        const memLabel = !sentLabel && !recvLabel && p.workingSet ? `Mem ${formatMb(p.workingSet)}` : null;
                                        const metrics = [sentLabel, recvLabel, memLabel].filter(Boolean).join(' / ') || `${t('uploadDelta')} 0.0 MB`;
                                        return (
                                            <div key={p.pid} className="flex justify-between text-xs border-b border-slate-200 dark:border-slate-600 py-2">
                                                <span className="font-bold flex items-center gap-2">
                                                    {p.name}
                                                    {p.isSuspicious && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">{t('suspicious')}</span>
                                                    )}
                                                </span>
                                                <span className="font-mono text-slate-500">{metrics}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {evidenceConns.length > 0 && (
                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                                    <p className="text-xs text-slate-500 mb-2">{t('connections')}</p>
                                    {evidenceConns.slice(0, 5).map((c: NetworkConn, i: number) => {
                                        const confidenceValue = clampConfidence(c.confidence ?? c.dataConfidence, c.isEstimated ? 0.2 : 1);
                                        const confidencePct = Math.round(confidenceValue * 100);
                                        const lowConfidence = c.isEstimated || confidenceValue < 0.5;
                                        return (
                                            <div key={`${c.remoteIp}-${i}`} className="flex justify-between text-xs border-b border-slate-200 dark:border-slate-600 py-2">
                                                <span className="font-bold flex items-center gap-2">
                                                    {maskValue(c.domain)}
                                                    {c.isNew && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold" title={t('new')}>{t('new')}</span>
                                                    )}
                                                    {lowConfidence && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 font-bold" title={c.isEstimated ? t('estimated') : t('lowConfidence')}>
                                                            {c.isEstimated ? t('estimated') : t('lowConfidence')}
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="text-right">
                                                    <span className="font-mono text-slate-500">{maskValue(c.remoteIp)}:{c.port}</span>
                                                    {c.processName && (
                                                        <span className="block text-[10px] text-slate-400">{c.processName}{c.pid ? ` (${c.pid})` : ''}</span>
                                                    )}
                                                    <span className="block text-[10px] text-slate-400">{t('connectionConfidence')}: {confidencePct}%</span>
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
