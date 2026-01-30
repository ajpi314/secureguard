import React, { useState, useMemo, useEffect } from 'react';
import { Skeleton } from '../components/ui/Skeleton';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Bell, Server, AlertOctagon, Share2, AlertTriangle, Eye, Search, CheckCircle } from 'lucide-react';
import { ResponsiveContainer, AreaChart, CartesianGrid, XAxis, YAxis, Tooltip, Area } from 'recharts';
import { Device, Alert } from '../types';
import { usePersistedState } from '../hooks/usePersistedState';

export const Overview = ({ devices, alerts, telemetry, t, isTeamsConnected, handleShareToTeams, onUpdateAlertStatus, onSelectAlert, maskValue, isLoading }: any) => {
    const [trafficRange, setTrafficRange] = usePersistedState<'1h' | '24h'>('sg-traffic-range', '1h');
    const [rangePulse, setRangePulse] = useState(false);
    const trafficData = useMemo(() => {
        if (!Array.isArray(telemetry)) return [];
        if (trafficRange === '1h') {
            const start = Math.max(0, telemetry.length - 12);
            return telemetry.slice(start);
        }
        return telemetry;
    }, [telemetry, trafficRange]);

    useEffect(() => {
        setRangePulse(true);
        const timer = setTimeout(() => setRangePulse(false), 250);
        return () => clearTimeout(timer);
    }, [trafficRange]);

    const handleRangeChange = (range: '1h' | '24h') => {
        if (range !== trafficRange) setTrafficRange(range);
    };

    // @ts-ignore
    const topUploaders = [...devices].sort((a: Device, b: Device) => b.bytesSentTotal - a.bytesSentTotal).slice(0, 3);
    const criticalDevices = devices.filter((d: Device) => d.riskScore >= 60).length;

    if (isLoading) {
        return (
            <div className="space-y-6 animate-fadeIn pb-10">
                <h1 className="text-2xl font-bold dark:text-white">{t('dashboard')}</h1>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {Array.from({ length: 3 }).map((_, idx) => (
                        <Card key={idx} className="p-4">
                            <Skeleton height="16px" width="40%" className="mb-2" />
                            <Skeleton height="32px" width="20%" />
                        </Card>
                    ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card className="p-6 h-80">
                        <Skeleton height="20px" width="30%" className="mb-4" />
                        <Skeleton height="100%" borderRadius="0.5rem" />
                    </Card>
                    <Card className="p-6 h-80">
                        <Skeleton height="20px" width="30%" className="mb-4" />
                        <div className="space-y-4">
                            <Skeleton height="40px" width="100%" />
                            <Skeleton height="40px" width="100%" />
                            <Skeleton height="40px" width="100%" />
                        </div>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fadeIn pb-10">
            <h1 className="text-2xl font-bold dark:text-white">{t('dashboard')}</h1>

            {/* KPI CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4 flex items-center justify-between"><div><p className="text-sm opacity-70">{t('alerts')}</p><h3 className="text-3xl font-bold mt-1 text-red-500">{alerts.filter((a: Alert) => a.status === 'active' || a.status === 'new').length}</h3></div><Bell className="w-10 h-10 text-red-500/20" /></Card>
                <Card className="p-4 flex items-center justify-between"><div><p className="text-sm opacity-70">{t('devices')}</p><h3 className="text-3xl font-bold mt-1 text-indigo-500">{devices.length}</h3></div><Server className="w-10 h-10 text-indigo-500/20" /></Card>
                <Card className="p-4 flex items-center justify-between"><div><p className="text-sm opacity-70">{t('risk')}</p><h3 className="text-3xl font-bold mt-1 text-amber-500">{criticalDevices}</h3></div><AlertOctagon className="w-10 h-10 text-amber-500/20" /></Card>
            </div>

            {/* TRAFFIC & UPLOADERS */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 h-80">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-bold">{t('networkTraffic')}</h3>
                        <div className="relative flex items-center bg-slate-100 dark:bg-slate-800 rounded-full p-1 shadow-inner" role="group" aria-label={t('timeRange')}>
                            <span className={`absolute top-1 bottom-1 left-1 w-12 rounded-full bg-white dark:bg-slate-700 transition-transform duration-300 ${trafficRange === '24h' ? 'translate-x-full' : 'translate-x-0'}`} />
                            <button
                                type="button"
                                onClick={() => handleRangeChange('1h')}
                                aria-pressed={trafficRange === '1h'}
                                title={t('range1h')}
                                className={`relative z-10 w-12 text-center text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 rounded-full ${trafficRange === '1h' ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-300'}`}
                            >
                                1H
                            </button>
                            <button
                                type="button"
                                onClick={() => handleRangeChange('24h')}
                                aria-pressed={trafficRange === '24h'}
                                title={t('range24h')}
                                className={`relative z-10 w-12 text-center text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 rounded-full ${trafficRange === '24h' ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-300'}`}
                            >
                                24H
                            </button>
                        </div>
                    </div>

                    <div className={`h-full transition-opacity duration-300 ${rangePulse ? 'opacity-80' : 'opacity-100'}`}>
                        {trafficData.length === 0 ? (
                            <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-300">
                                {t('noTelemetry')}
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={trafficData} key={trafficRange}>
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                                    <XAxis dataKey="time" hide />
                                    <YAxis hide />
                                    <Tooltip />
                                    <Area type="monotone" dataKey="normal" stroke="#10b981" fill="#10b981" fillOpacity={0.1} animationDuration={500} />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>

                <Card className="p-6 h-80">
                    <h3 className="font-bold mb-4">{t('topUploaders')}</h3>
                    <div className="space-y-3">
                        {topUploaders.length === 0 ? (
                            <div className="h-24 flex items-center justify-center text-xs text-slate-500 dark:text-slate-300">
                                {t('noUploaders')}
                            </div>
                        ) : (
                            topUploaders.map((d: Device) => (
                                <div key={d.id} className="flex justify-between items-center p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center gap-3"><div className="w-8 h-8 rounded bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-xs">{maskValue(d.hostname).slice(0, 2)}</div><div><p className="text-sm font-bold">{maskValue(d.hostname)}</p><p className="text-xs opacity-60">{maskValue(d.user)}</p></div></div>
                                    <span className="text-sm font-mono text-red-500">{(d.bytesSentTotal / 1000000).toFixed(1)} MB</span>
                                </div>
                            ))
                        )}
                    </div>
                </Card>
            </div>

            {/* ALERTS WITH ACTIONS */}
            <div className="grid grid-cols-1 gap-4">
                <h3 className="font-bold text-slate-700 dark:text-slate-200 mt-4">Alertas Recientes</h3>
                {alerts.map((alert: Alert) => (
                    <Card key={alert.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className={`p-2 rounded-full ${alert.severity === 'high' || alert.severity === 'critical' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}><AlertTriangle className="w-5 h-5" /></div>
                            <div>
                                <h4 className="font-bold text-sm dark:text-white flex items-center gap-2">
                                    {alert.type}
                                    <Badge severity={alert.status} />
                                </h4>
                                <p className="text-xs text-slate-500">{maskValue(alert.hostname)} - Score: {alert.score} - {alert.timestamp}</p>
                                {alert.assignedTo && <p className="text-[10px] text-indigo-500 mt-1">{t('assigned')}: {alert.assignedTo}</p>}
                            </div>
                        </div>

                        <div className="flex gap-2">
                            <button onClick={() => onSelectAlert(alert)} className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-200 transition-colors flex items-center gap-1">
                                <Eye className="w-3 h-3" /> {t('view')}
                            </button>
                            {(alert.status === 'new' || alert.status === 'active') && (
                                <button onClick={() => onUpdateAlertStatus(alert.id, 'investigating')} className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-200 transition-colors flex items-center gap-1">
                                    <Search className="w-3 h-3" /> {t('investigate')}
                                </button>
                            )}
                            {alert.status === 'investigating' && (
                                <button onClick={() => onUpdateAlertStatus(alert.id, 'resolved')} className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-xs font-bold hover:bg-emerald-200 transition-colors flex items-center gap-1">
                                    <CheckCircle className="w-3 h-3" /> {t('resolve')}
                                </button>
                            )}
                            {isTeamsConnected && (
                                <button onClick={() => handleShareToTeams(alert.id)} className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-colors">
                                    <Share2 className="w-3 h-3" /> {t('shareTeams')}
                                </button>
                            )}
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
};
