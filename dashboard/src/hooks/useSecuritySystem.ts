import { useState, useRef, useCallback, useEffect } from 'react';
import { Device, Alert, PolicyRule, TelemetryEntry, OutboxEntry, OutboxSummary, AttendanceConfig, AlertStatus, ToastType } from '../types';
import { apiGet, apiPost, getUseMocks } from '../services/api';
import { MockBackendService } from '../services/mockBackend';
import { normalizeDevice, normalizeAlert, normalizeOutboxEntry, normalizeOutboxSummary, normalizeProcesses, normalizeConnections, normalizeRiskFactors } from '../utils/normalizers';
import { formatTime, getSlaMinutes } from '../utils/formatters';

export const useSecuritySystem = (
    isAuthenticated: boolean,
    currentOrgId: string,
    addToast: (msg: string, type: ToastType) => void,
    onUnauthorized?: () => void
) => {

    const [devices, setDevices] = useState<Device[]>([]);
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [policies, setPolicies] = useState<PolicyRule[]>([]);
    const [policiesByOrg, setPoliciesByOrg] = useState<Record<string, PolicyRule[]>>({});
    const [telemetry, setTelemetry] = useState<any[]>([]);
    const [deviceTelemetry, setDeviceTelemetry] = useState<Record<string, TelemetryEntry[]>>({});
    const [telemetryLoadingId, setTelemetryLoadingId] = useState<string | null>(null);

    const [outboxEntries, setOutboxEntries] = useState<OutboxEntry[]>([]);
    const [outboxSummary, setOutboxSummary] = useState<OutboxSummary>(() => ({
        pending: 0,
        processing: 0,
        retry: 0,
        failed: 0,
        sent: 0,
        skipped: 0
    }));

    const [isLoadingData, setIsLoadingData] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [refreshTick, setRefreshTick] = useState(0);
    const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
    const refreshLockRef = useRef(false);
    const mountedRef = useRef(false);

    const updateAlertStatus = useCallback(async (alertId: string, status: AlertStatus, user: string) => {
        try {
            if (!getUseMocks()) {
                await apiPost(`/api/alerts/${alertId}/status`, { status, user });
            }
            setAlerts(prev => prev.map(a =>
                a.id === alertId ? { ...a, status, assignedTo: status === 'investigating' ? user : a.assignedTo, resolvedAt: status === 'resolved' ? new Date().toLocaleTimeString() : undefined } : a
            ));
            addToast(`Alerta ${alertId} actualizada a: ${status.toUpperCase()}`, 'info');
        } catch (err: any) {
            addToast(`Error actualizando alerta ${alertId}`, 'error');
        }
    }, [addToast]);

    const assignAlert = useCallback(async (alertId: string, assignee?: string) => {
        try {
            if (!getUseMocks()) {
                await apiPost(`/api/alerts/${alertId}/assign`, { assignedTo: assignee || null });
            }
            setAlerts(prev => prev.map(a => {
                if (a.id !== alertId) return a;
                const nextStatus = a.status === 'new' && assignee ? 'investigating' : a.status;
                return { ...a, assignedTo: assignee || undefined, status: nextStatus };
            }));
            addToast(`Alerta ${alertId} asignada`, 'info');
        } catch (err: any) {
            addToast(`Error asignando alerta ${alertId}`, 'error');
        }
    }, [addToast]);

    const updateDeviceSchedule = useCallback(async (deviceId: string, newConfig: AttendanceConfig) => {
        try {
            if (!getUseMocks()) {
                await apiPost(`/api/devices/${deviceId}/schedule`, newConfig);
            }
            setDevices(prev => prev.map(d => d.id === deviceId ? { ...d, attendanceConfig: newConfig } : d));
            addToast(`Horario actualizado para dispositivo ${deviceId}`, 'success');
        } catch (err: any) {
            addToast(`Error actualizando horario ${deviceId}`, 'error');
        }
    }, [addToast]);

    const loadDeviceTelemetry = useCallback(async (deviceId: string) => {
        if (!deviceId) return;
        setTelemetryLoadingId(deviceId);
        try {
            if (getUseMocks()) {
                const baseDevice = devices.find(d => d.id === deviceId);
                const now = Date.now();
                const mock = Array.from({ length: 6 }).map((_, idx) => ({
                    ts: now - idx * 5 * 60 * 1000,
                    bytesSentTotal: baseDevice?.bytesSentTotal ?? 0,
                    bytesRecvTotal: baseDevice?.bytesRecvTotal ?? 0,
                    bytesSentDelta: Math.floor((baseDevice?.bytesSentTotal ?? 0) / 6),
                    bytesRecvDelta: Math.floor((baseDevice?.bytesRecvTotal ?? 0) / 6),
                    topProcesses: baseDevice?.topProcesses ?? [],
                    connections: baseDevice?.connections ?? [],
                    activityTags: (baseDevice as any)?.activityTags ?? [],
                    recentWorkFiles: (baseDevice as any)?.recentWorkFiles ?? [],
                    connectionStats: (baseDevice as any)?.connectionStats ?? null
                }));
                // @ts-ignore
                setDeviceTelemetry(prev => ({ ...prev, [deviceId]: mock }));
                return;
            }

            const response = await apiGet(`/api/telemetry?deviceId=${encodeURIComponent(deviceId)}&limit=12`);
            const rows = Array.isArray(response?.telemetry) ? response.telemetry : [];
            const normalized = rows.map((entry: any) => ({
                ts: entry.ts || Date.now(),
                bytesSentTotal: Number(entry.bytesSentTotal || 0),
                bytesRecvTotal: Number(entry.bytesRecvTotal || 0),
                bytesSentDelta: Number(entry.bytesSentDelta || 0),
                bytesRecvDelta: Number(entry.bytesRecvDelta || 0),
                topProcesses: normalizeProcesses(entry.topProcesses || []),
                connections: normalizeConnections(entry.connections || [], entry.ts),
                activityTags: Array.isArray(entry.activityTags) ? entry.activityTags : [],
                recentWorkFiles: Array.isArray(entry.recentWorkFiles) ? entry.recentWorkFiles : [],
                connectionStats: entry.connectionStats || null
            }));
            setDeviceTelemetry(prev => ({ ...prev, [deviceId]: normalized }));
        } catch (err: any) {
            addToast("Error al cargar evidencia", 'error');
        } finally {
            setTelemetryLoadingId(prev => (prev === deviceId ? null : prev));
        }
    }, [addToast, devices]);

    const togglePolicy = useCallback((policyId: string) => {
        setPolicies(prev => {
            const next = prev.map(p => p.id === policyId ? { ...p, enabled: !p.enabled } : p);
            setPoliciesByOrg(map => ({ ...map, [currentOrgId]: next }));
            return next;
        });
    }, [currentOrgId]);

    const [auditLogs, setAuditLogs] = useState<any[]>([]);

    const fetchAuditLogs = useCallback(async () => {
        if (!isAuthenticated || !currentOrgId) return;
        try {
            if (getUseMocks()) {
                const mockLogs = Array.from({ length: 15 }).map((_, i) => ({
                    id: `log-${i}`,
                    ts: Date.now() - i * 3600000,
                    actor: i % 2 === 0 ? 'admin@cyberdyne.com' : 'system',
                    action: ['COMPANY_UPDATE', 'POLICY_UPDATE', 'USER_CREATE'][i % 3],
                    meta: JSON.stringify({ changes: 'test' })
                }));
                setAuditLogs(mockLogs);
            } else {
                const resp = await apiGet(`/api/audit?companyId=${encodeURIComponent(currentOrgId)}&limit=50`);
                setAuditLogs(Array.isArray(resp?.logs) ? resp.logs : []);
            }
        } catch (err) {
            console.error(err);
        }
    }, [isAuthenticated, currentOrgId]);

    const fetchData = useCallback(async (isRefresh = false) => {
        if (!isAuthenticated || !currentOrgId) return;
        if (refreshLockRef.current) return;
        refreshLockRef.current = true;
        if (mountedRef.current) {
            if (isRefresh) {
                setIsRefreshing(true);
            } else {
                setIsLoadingData(true);
            }
        }

        try {
            if (getUseMocks()) {
                const [d, a] = await Promise.all([
                    MockBackendService.getInitialDevices(currentOrgId),
                    MockBackendService.getInitialAlerts(currentOrgId)
                ]);

                const mockLogs = Array.from({ length: 15 }).map((_, i) => ({
                    id: `log-${i}`,
                    ts: Date.now() - i * 3600000,
                    actor: i % 2 === 0 ? 'admin@cyberdyne.com' : 'system',
                    action: ['COMPANY_UPDATE', 'POLICY_UPDATE', 'USER_CREATE'][i % 3],
                    meta: JSON.stringify({ changes: 'test' })
                }));

                const mockTelemetry = [];
                for (let i = 20; i > 0; i--) mockTelemetry.push({ time: `-${i}m`, normal: Math.random() * 100, anomaly: Math.random() * 10 });

                if (mountedRef.current) {
                    setDevices(d);
                    // @ts-ignore
                    setAlerts(a);
                    setAuditLogs(mockLogs);
                    setTelemetry(mockTelemetry);
                    setOutboxEntries([]);
                    setOutboxSummary({
                        pending: 0,
                        processing: 0,
                        retry: 0,
                        failed: 0,
                        sent: 0,
                        skipped: 0
                    });
                }
            } else {
                const [deviceResp, alertResp, telemetryResp, outboxResp, auditResp] = await Promise.all([
                    apiGet(`/api/devices?companyId=${encodeURIComponent(currentOrgId)}`),
                    apiGet(`/api/alerts?companyId=${encodeURIComponent(currentOrgId)}`),
                    apiGet(`/api/telemetry/summary?companyId=${encodeURIComponent(currentOrgId)}&limit=30`),
                    apiGet(`/api/outbox?companyId=${encodeURIComponent(currentOrgId)}&limit=40`),
                    apiGet(`/api/audit?companyId=${encodeURIComponent(currentOrgId)}&limit=50`)
                ]);

                const rawDevices = Array.isArray(deviceResp?.devices) ? deviceResp.devices : [];
                const rawAlerts = Array.isArray(alertResp?.alerts) ? alertResp.alerts : [];
                const rawOutbox = Array.isArray(outboxResp?.outbox) ? outboxResp.outbox : [];
                const normalizedOutbox = rawOutbox.map(normalizeOutboxEntry);
                const summary = normalizeOutboxSummary(outboxResp?.summary);

                const normalizedDevices = rawDevices.map(normalizeDevice);
                const normalizedAlerts = rawAlerts.map((alert: any) => {
                    const normalized = normalizeAlert(alert);
                    return { ...normalized, slaMinutes: normalized.slaMinutes ?? getSlaMinutes(normalized.severity) };
                });

                const series = Array.isArray(telemetryResp?.series) ? telemetryResp.series : [];
                const chart = series.map((point: any) => ({
                    time: formatTime(point.ts, { hour: '2-digit', minute: '2-digit' }),
                    normal: Number((point.total || 0) / 1e6).toFixed(1),
                    anomaly: 0
                })).map((row: any) => ({ ...row, normal: Number(row.normal) }));

                const normalizedAudit = (Array.isArray(auditResp?.logs) ? auditResp.logs : []).map((log: any) => ({
                    id: log.id,
                    ts: log.created_at || log.ts,
                    actor: log.actor_email || log.actor || 'system',
                    action: log.action,
                    meta: typeof log.metadata_json === 'string' ? log.metadata_json : JSON.stringify(log.metadata_json || {})
                }));

                if (mountedRef.current) {
                    setDevices(normalizedDevices);
                    setAlerts(normalizedAlerts);
                    setTelemetry(chart);
                    setOutboxEntries(normalizedOutbox);
                    setOutboxSummary(summary);
                    setAuditLogs(normalizedAudit);
                }
            }

            if (mountedRef.current) {
                setLastUpdatedAt(Date.now());
                if (isRefresh) {
                    setRefreshTick(prev => prev + 1);
                }
            }
        } catch (err: any) {
            if (mountedRef.current && !isRefresh) {
                const status = err?.status;
                const message = `${err?.message || ''}`;
                const match = message.match(/HTTP\s+(\d+)/i);
                const statusFromMessage = match ? Number(match[1]) : null;
                const code = status || statusFromMessage;
                if (code === 401 || code === 403) {
                    if (onUnauthorized) onUnauthorized();
                    addToast("Sesión expirada. Inicia sesión nuevamente.", 'warning');
                } else if (code === 0) {
                    addToast("Backend sin respuesta. Revisa si está iniciado.", 'error');
                } else {
                    addToast("Error de conexión.", 'error');
                }
            }
        } finally {
            if (mountedRef.current) {
                if (isRefresh) {
                    setIsRefreshing(false);
                } else {
                    setIsLoadingData(false);
                }
            }
            refreshLockRef.current = false;
        }
    }, [isAuthenticated, currentOrgId, addToast, onUnauthorized]);

    const refreshNow = useCallback(() => {
        fetchData(true);
    }, [fetchData]);

    const retryOutboxEntry = useCallback(async (outboxId: string) => {
        if (!outboxId) return;
        try {
            if (getUseMocks()) {
                setOutboxEntries(prev => prev.map(entry => entry.id === outboxId ? {
                    ...entry,
                    status: 'pending',
                    lastError: null,
                    nextAttemptAt: Date.now(),
                    updatedAt: Date.now()
                } : entry));
            } else {
                await apiPost(`/api/outbox/${encodeURIComponent(outboxId)}/retry`, {});
                await fetchData(true);
            }
            addToast("Reintento de notificación programado.", 'success');
        } catch (err: any) {
            addToast("Error reintentando notificación.", 'error');
        }
    }, [addToast, fetchData]);

    useEffect(() => {
        if (!isAuthenticated || !currentOrgId) {
            setLastUpdatedAt(null);
            return;
        }

        mountedRef.current = true;
        setLastUpdatedAt(null);
        fetchData(false);
        const interval = setInterval(() => {
            fetchData(true);
        }, 15000);

        return () => {
            mountedRef.current = false;
            refreshLockRef.current = false;
            clearInterval(interval);
        };
    }, [isAuthenticated, currentOrgId, fetchData]);

    useEffect(() => {
        if (!isAuthenticated || !currentOrgId) return;
        let mounted = true;

        const loadPolicies = async () => {
            const cached = policiesByOrg[currentOrgId];
            if (cached) {
                setPolicies(cached);
                return;
            }

            try {
                let policySet: PolicyRule[] = [];
                if (getUseMocks()) {
                    policySet = await MockBackendService.getPolicies(currentOrgId);
                } else {
                    const policyResp = await apiGet(`/api/company-policies?companyId=${encodeURIComponent(currentOrgId)}`);
                    const rules = Array.isArray(policyResp?.rules) ? policyResp.rules : [];
                    policySet = rules.map((rule: any) => ({
                        id: rule.id,
                        name: rule.description || rule.id,
                        description: `Score +${rule.score - 0}`,
                        enabled: true,
                        category: 'DLP'
                    }));
                }

                if (mounted) {
                    setPolicies(policySet);
                    setPoliciesByOrg(prev => ({ ...prev, [currentOrgId]: policySet }));
                }

            } catch (err) {
                if (mounted) addToast("Error al cargar políticas.", 'error');
            }
        };

        loadPolicies();

        return () => { mounted = false; };
    }, [isAuthenticated, currentOrgId, policiesByOrg, addToast]);

    return { devices, setDevices, alerts, updateAlertStatus, assignAlert, updateDeviceSchedule, policies, togglePolicy, telemetry, deviceTelemetry, loadDeviceTelemetry, telemetryLoadingId, outboxEntries, outboxSummary, retryOutboxEntry, isLoadingData, isRefreshing, lastUpdatedAt, refreshNow, refreshTick, auditLogs };
};
