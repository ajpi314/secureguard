import React from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Clock, Coffee, CheckCircle } from 'lucide-react';
import { Device } from '../types';

export const People = ({ devices, t, onSelectDevice, userRole, maskValue }: any) => {
    const lateArrivals = devices.filter((d: Device) => d.attendanceStatus?.isLate).length;
    const lunchExtended = devices.filter((d: Device) => d.attendanceStatus?.isLunchExtended).length;
    const onTime = devices.filter((d: Device) => !d.attendanceStatus?.isLate && !d.attendanceStatus?.isLunchExtended).length;
    const canEdit = userRole === 'ADMIN' || userRole === 'SUPERADMIN' || userRole === 'HR';

    return (
        <div className="space-y-6 animate-fadeIn pb-10">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold dark:text-white">{t('peopleTitle')}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t('attendanceSummary')}</p>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">{devices.length} colaboradores</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{t('lateEmployees')}</p>
                        <h3 className="text-2xl font-bold text-red-500">{lateArrivals}</h3>
                    </div>
                    <Clock className="w-8 h-8 text-red-500/20" />
                </Card>
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{t('extendedLunches')}</p>
                        <h3 className="text-2xl font-bold text-amber-500">{lunchExtended}</h3>
                    </div>
                    <Coffee className="w-8 h-8 text-amber-500/20" />
                </Card>
                <Card className="p-4 flex items-center justify-between">
                    <div>
                        <p className="text-xs opacity-70">{t('onTime')}</p>
                        <h3 className="text-2xl font-bold text-emerald-500">{onTime}</h3>
                    </div>
                    <CheckCircle className="w-8 h-8 text-emerald-500/20" />
                </Card>
            </div>

            <Card className="overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold">
                        <tr>
                            <th className="px-6 py-4">Empleado</th>
                            <th className="px-6 py-4">Equipo</th>
                            <th className="px-6 py-4">Turno</th>
                            <th className="px-6 py-4">Llegada</th>
                            <th className="px-6 py-4">Almuerzo</th>
                            <th className="px-6 py-4">Estado</th>
                            <th className="px-6 py-4 text-right">{'Acción'}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {devices.map((device: Device) => {
                            const statusLabel = device.attendanceStatus?.isLate
                                ? t('lateArrival')
                                : device.attendanceStatus?.isLunchExtended
                                    ? t('extLunch')
                                    : t('onTime');
                            const severity = device.attendanceStatus?.isLate || device.attendanceStatus?.isLunchExtended ? 'warning' : 'resolved';
                            return (
                                <tr key={device.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700 dark:text-white">{maskValue(device.user)}</div>
                                        <div className="text-[10px] text-slate-400 uppercase tracking-wide">{device.userRole}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold">{maskValue(device.hostname)}</div>
                                        <div className="text-[10px] text-slate-400">{(device as any).department}</div>
                                    </td>
                                    <td className="px-6 py-4 font-mono text-xs">{device.attendanceConfig.shiftStart} - {device.attendanceConfig.shiftEnd}</td>
                                    <td className="px-6 py-4 text-xs font-mono">{device.attendanceStatus.actualArrival}</td>
                                    <td className="px-6 py-4 text-xs font-mono">{device.attendanceStatus.actualLunchDuration}m</td>
                                    <td className="px-6 py-4"><Badge severity={severity} label={statusLabel} /></td>
                                    <td className="px-6 py-4 text-right">
                                        <button onClick={() => onSelectDevice(device)} className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600">Ver detalle</button>
                                        {canEdit && (
                                            <button onClick={() => onSelectDevice(device)} className="ml-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700">Editar</button>
                                        )}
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
