import React from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Search } from 'lucide-react';
import { Device, ConnectionStats, CompanySchedule } from '../types';

export const Devices = ({ devices, searchQuery, t, onSelectDevice, maskValue, isLoading, onSearch, policyConfig }: any) => {
    const filtered = (devices || []).filter((d: Device) => d.hostname.toLowerCase().includes(searchQuery.toLowerCase()) || d.user.toLowerCase().includes(searchQuery.toLowerCase()));
    const minEstatsCoverage = Number.isFinite(policyConfig?.minEstatsCoverage) ? policyConfig.minEstatsCoverage : 0.5;
    const minDnsCoverage = Number.isFinite(policyConfig?.minDnsCoverage) ? policyConfig.minDnsCoverage : 0.6;
    const formatPercent = (value?: number | null) => (value === null || value === undefined ? '-' : `${Math.round(value * 100)}%`);
    const renderQualityBadge = (stats?: ConnectionStats | null) => {
        if (!stats || (stats.estatsCoverage === undefined && stats.dnsCoverage === undefined)) {
            return <span className="text-xs text-slate-400">-</span>;
        }
        const estats = typeof stats.estatsCoverage === 'number' ? stats.estatsCoverage : null;
        const dns = typeof stats.dnsCoverage === 'number' ? stats.dnsCoverage : null;
        const estatsOk = estats !== null && estats >= minEstatsCoverage;
        const dnsOk = dns !== null && dns >= minDnsCoverage;
        let colorClass = 'bg-amber-100 text-amber-800';
        if (estatsOk && dnsOk) colorClass = 'bg-emerald-100 text-emerald-700';
        else if (!estatsOk && !dnsOk) colorClass = 'bg-red-100 text-red-700';
        return (
            <span className={`inline-flex items-center gap-2 px-2 py-1 rounded-full text-[10px] font-bold ${colorClass}`}>
                <span>E:{formatPercent(estats)}</span>
                <span>D:{formatPercent(dns)}</span>
            </span>
        );
    };
    if (isLoading) {
        return (
            <div className="flex flex-col gap-6 h-full animate-fadeIn">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <h2 className="text-2xl font-bold dark:text-white">{t('devices')}</h2>
                    <div className="h-10 w-full md:w-72 rounded-lg bg-slate-100 dark:bg-slate-700 animate-pulse" />
                </div>
                <Card className="p-6">
                    <div className="space-y-3">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="h-10 rounded bg-slate-100 dark:bg-slate-700 animate-pulse"></div>
                        ))}
                    </div>
                </Card>
            </div>
        );
    }
    return (
        <div className="flex flex-col gap-6 h-full animate-fadeIn">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <h2 className="text-2xl font-bold dark:text-white">{t('devices')}</h2>
                <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => onSearch && onSearch(e.target.value)}
                        placeholder={t('searchPlaceholder')}
                        autoComplete="off"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-700 dark:text-slate-200"
                    />
                </div>
            </div>
            <Card className="flex-1 overflow-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold sticky top-0">
                        <tr>
                            <th className="px-6 py-4">Host</th>
                            <th className="px-6 py-4">{t('userHeader')}</th>
                            <th className="px-6 py-4">{t('scheduleHeader')}</th>
                            <th className="px-6 py-4">{'Tráfico (S/R)'}</th>
                            <th className="px-6 py-4">{t('dataQuality')}</th>
                            <th className="px-6 py-4">Score</th>
                            <th className="px-6 py-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {filtered.length === 0 && (
                            <tr>
                                <td colSpan={7} className="px-6 py-8 text-center text-sm text-slate-400">
                                    Sin dispositivos para los filtros actuales.
                                </td>
                            </tr>
                        )}
                        {filtered.map((d: Device) => (
                            <tr key={d.id} onClick={() => onSelectDevice(d)} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer" tabIndex={0} role="button" onKeyDown={(e) => { if (e.key === 'Enter') onSelectDevice(d); }}>
                                <td className="px-6 py-4 font-bold">{maskValue(d.hostname)}</td>
                                <td className="px-6 py-4">
                                    <div className="font-bold text-slate-700 dark:text-white">{maskValue(d.user)}</div>
                                    <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">{d.userRole || 'Empleado'}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-1 rounded text-xs font-mono">{d.workHours || 'Standard'}</span>
                                </td>
                                <td className="px-6 py-4 font-mono text-xs"><span className="text-red-500">Up {(d.bytesSentTotal / 1e6).toFixed(0)}MB</span> <span className="text-emerald-500">Down {(d.bytesRecvTotal / 1e6).toFixed(0)}MB</span></td>
                                <td className="px-6 py-4">{renderQualityBadge(d.connectionStats)}</td>
                                <td className="px-6 py-4 font-bold">{d.riskScore}</td><td className="px-6 py-4"><Badge severity={d.status} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    );
};
