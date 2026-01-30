import React from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { LogOut, Shield, CheckCircle } from 'lucide-react';
import { Alert } from '../types';

export const Employee = ({ currentUser, device, alerts, t, onLogout, maskValue }: any) => {
    const myAlerts = alerts.filter((alert: Alert) => device && alert.deviceId === device.id).slice(0, 3);

    return (
        <main className="flex-1 relative z-10 flex flex-col bg-slate-50">
            <header className="flex justify-end p-4">
                <button onClick={onLogout} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 shadow-sm rounded-lg text-xs font-bold hover:bg-red-50 text-slate-700 hover:text-red-600 transition-all cursor-pointer"><LogOut className="w-4 h-4" /> Salir</button>
            </header>
            <div className="flex-1 flex items-start justify-center p-6">
                <div className="w-full max-w-5xl space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card className="p-6 border-t-4 border-emerald-500 bg-white shadow-md">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center border border-emerald-100"><Shield className="w-6 h-6 text-emerald-600" /></div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-800">Agente de Seguridad Activo</h2>
                                    <p className="text-xs text-slate-500 font-medium">{maskValue(currentUser?.name)}</p>
                                </div>
                            </div>
                            <div className="bg-slate-50 p-4 rounded-lg text-xs text-left space-y-2 border border-slate-200">
                                <p className="flex items-center gap-2 text-slate-700"><CheckCircle className="w-4 h-4 text-emerald-500" /> Monitoreo de Procesos</p>
                                <p className="flex items-center gap-2 text-slate-700"><CheckCircle className="w-4 h-4 text-emerald-500" /> DLP Activo</p>
                            </div>
                        </Card>
                        <Card className="p-6 bg-white shadow-md">
                            <h3 className="font-bold text-slate-800 mb-4 text-base">{t('mySchedule')}</h3>
                            {device ? (
                                <div className="space-y-4 text-sm">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">{t('workHours')}</p>
                                            <p className="font-mono font-bold text-slate-700 text-lg">{device.attendanceConfig.shiftStart} - {device.attendanceConfig.shiftEnd}</p>
                                        </div>
                                        <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">{t('lunchBreak')}</p>
                                            <p className="font-mono font-bold text-slate-700 text-lg">{device.attendanceConfig.lunchStart} <span className="text-xs text-slate-400">({device.attendanceConfig.lunchDuration}m)</span></p>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                                        <div>
                                            <p className="text-xs text-slate-500">{t('arrival')}</p>
                                            <p className={`font-mono font-bold text-lg ${device.attendanceStatus.isLate ? 'text-red-500' : 'text-emerald-500'}`}>{device.attendanceStatus.actualArrival}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs text-slate-500">{t('lunch')}</p>
                                            <p className={`font-mono font-bold text-lg ${device.attendanceStatus.isLunchExtended ? 'text-red-500' : 'text-emerald-500'}`}>{device.attendanceStatus.actualLunchDuration}m</p>
                                        </div>
                                    </div>
                                    <button className="w-full mt-2 px-3 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 shadow-sm transition-colors">{t('requestChange')}</button>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-8 text-center bg-slate-50 rounded border border-dashed border-slate-200">
                                    <p className="text-sm font-medium text-slate-600">{t('noEmployeeDevice')}</p>
                                    <p className="text-xs text-slate-400 mt-1">Contacte a soporte para asignación.</p>
                                </div>
                            )}
                        </Card>
                    </div>

                    <Card className="p-6 bg-white shadow-md">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="font-bold text-slate-800 text-base">{t('myAlerts')}</h3>
                            <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs font-bold rounded-full">{myAlerts.length} alertas</span>
                        </div>
                        <div className="space-y-3">
                            {myAlerts.length === 0 && (
                                <div className="text-center py-8">
                                    <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-2">
                                        <Shield className="w-6 h-6 text-slate-300" />
                                    </div>
                                    <p className="text-sm text-slate-500 font-medium">Sin alertas recientes.</p>
                                    <p className="text-xs text-slate-400">Su actividad está segura.</p>
                                </div>
                            )}
                            {myAlerts.map((alert: Alert) => (
                                <div key={alert.id} className="flex items-center justify-between p-4 rounded-lg border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/30 transition-all bg-white shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-2 h-2 rounded-full ${(alert.severity || '').toUpperCase() === 'CRITICAL' ? 'bg-red-500' : 'bg-orange-400'}`}></div>
                                        <div>
                                            <p className="text-sm font-bold text-slate-700">{alert.type}</p>
                                            <p className="text-xs text-slate-500">{alert.timestamp}</p>
                                        </div>
                                    </div>
                                    <Badge severity={alert.severity} label={alert.severity} />
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </div>
        </main>
    );
};
