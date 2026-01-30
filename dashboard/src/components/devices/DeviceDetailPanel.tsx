import React, { useState, useEffect } from 'react';
import { Device, AttendanceConfig } from '../../types';
import { AlertTriangle, CheckCircle, Clock, Edit2, Save, X } from 'lucide-react';
import { clampConfidence } from '../../utils/formatters';

interface DeviceDetailPanelProps {
    device: Device;
    t: (key: string) => string;
    onClose: () => void;
    isOrgAdmin: boolean;
    currentUser: any;
    onUpdateSchedule: (deviceId: string, config: AttendanceConfig) => Promise<void>;
    maskValue: (value: string | undefined) => string;
}

export const DeviceDetailPanel = ({
    device,
    t,
    onClose,
    isOrgAdmin,
    currentUser,
    onUpdateSchedule,
    maskValue
}: DeviceDetailPanelProps) => {
    const [isEditingSchedule, setIsEditingSchedule] = useState(false);
    const [tempSchedule, setTempSchedule] = useState<AttendanceConfig | null>(null);
    const [activeDetailTab, setActiveDetailTab] = useState<'rules' | 'processes' | 'connections'>('rules');

    // Initialize temp schedule when entering edit mode
    useEffect(() => {
        if (isEditingSchedule && device.attendanceConfig) {
            setTempSchedule({ ...device.attendanceConfig });
        }
    }, [isEditingSchedule, device]);

    const handleSaveSchedule = async () => {
        if (!tempSchedule) return;
        await onUpdateSchedule(device.id, tempSchedule);
        setIsEditingSchedule(false);
    };

    const deviceTitleId = `device-detail-${device.id}`;

    return (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 flex justify-end no-print" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={deviceTitleId}
                className="w-full md:w-[500px] bg-white dark:bg-slate-800 h-full shadow-2xl overflow-y-auto animate-slideInRight border-l dark:border-slate-700"
                onClick={e => e.stopPropagation()}
            >
                <div className="p-6 border-b dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
                    <div>
                        <h3 id={deviceTitleId} className="font-bold text-xl dark:text-white">{maskValue(device.hostname)}</h3>
                        <p className="text-sm opacity-60">{maskValue(device.ip)}</p>
                    </div>
                    <button onClick={onClose} aria-label="Close device detail"><X className="w-6 h-6" /></button>
                </div>

                <div className="p-6 space-y-6">
                    {/* ASISTENCIA (EDITABLE POR ADMIN) */}
                    {device.attendanceConfig && (
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                            <div className="flex justify-between items-center mb-3">
                                <h4 className="font-bold text-indigo-600 flex items-center gap-2"><Clock className="w-4 h-4" /> {t('attendanceHeader')}</h4>
                                {/* Boton Editar solo para Admins */}
                                {(isOrgAdmin || currentUser?.role === 'HR') && !isEditingSchedule && (
                                    <button onClick={() => setIsEditingSchedule(true)} className="text-xs text-indigo-500 hover:underline flex items-center gap-1"><Edit2 className="w-3 h-3" /> {t('editSchedule')}</button>
                                )}
                            </div>

                            {isEditingSchedule ? (
                                /* MODO EDICION */
                                <div className="space-y-3 bg-white dark:bg-slate-800 p-3 rounded border border-slate-200 dark:border-slate-600">
                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-[10px] uppercase text-slate-400 font-bold">Inicio</label>
                                            <input type="time" value={tempSchedule?.shiftStart || ''} onChange={e => setTempSchedule(prev => prev ? { ...prev, shiftStart: e.target.value } : null)} className="w-full text-xs p-1 rounded bg-slate-100 dark:bg-slate-700" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] uppercase text-slate-400 font-bold">Fin</label>
                                            <input type="time" value={tempSchedule?.shiftEnd || ''} onChange={e => setTempSchedule(prev => prev ? { ...prev, shiftEnd: e.target.value } : null)} className="w-full text-xs p-1 rounded bg-slate-100 dark:bg-slate-700" />
                                        </div>
                                        {/* NUEVOS CAMPOS */}
                                        <div>
                                            <label className="text-[10px] uppercase text-slate-400 font-bold">{t('lunchStartLabel') || "Inicio Colaci\u00f3n"}</label>
                                            <input type="time" value={tempSchedule?.lunchStart || ''} onChange={e => setTempSchedule(prev => prev ? { ...prev, lunchStart: e.target.value } : null)} className="w-full text-xs p-1 rounded bg-slate-100 dark:bg-slate-700" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] uppercase text-slate-400 font-bold">{t('lunchDurationLabel') || "Minutos Colaci\u00f3n"}</label>
                                            <input type="number" value={tempSchedule?.lunchDuration || 0} onChange={e => setTempSchedule(prev => prev ? { ...prev, lunchDuration: parseInt(e.target.value) } : null)} className="w-full text-xs p-1 rounded bg-slate-100 dark:bg-slate-700" />
                                        </div>
                                    </div>
                                    <div className="flex gap-2 justify-end pt-2">
                                        <button onClick={() => setIsEditingSchedule(false)} className="px-2 py-1 text-xs text-slate-500">{t('cancelEdit')}</button>
                                        <button onClick={handleSaveSchedule} className="px-2 py-1 text-xs bg-indigo-600 text-white rounded flex items-center gap-1"><Save className="w-3 h-3" /> {t('saveSchedule')}</button>
                                    </div>
                                </div>
                            ) : (
                                /* MODO VISTA */
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <p className="text-xs text-slate-500">{t('workHours')}</p>
                                        <p className="font-mono font-bold dark:text-white">{device.attendanceConfig.shiftStart} ? {device.attendanceConfig.shiftEnd}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">{t('lunchBreak')}</p>
                                        <p className="font-mono font-bold dark:text-white">{device.attendanceConfig.lunchStart} ({device.attendanceConfig.lunchDuration}m)</p>
                                    </div>
                                    {/* Estado de Llegada */}
                                    <div>
                                        <p className="text-xs text-slate-500">{t('arrival')}</p>
                                        <p className={`font-mono font-bold ${device.attendanceStatus?.isLate ? 'text-red-500' : 'text-emerald-500'}`}>
                                            {device.attendanceStatus?.actualArrival} {device.attendanceStatus?.isLate && <span className="text-[10px] bg-red-100 dark:bg-red-900/30 px-1 rounded ml-1">TARDANZA</span>}
                                        </p>
                                    </div>
                                    {/* Estado de Almuerzo */}
                                    <div>
                                        <p className="text-xs text-slate-500">{t('lunch')}</p>
                                        <p className={`font-mono font-bold ${device.attendanceStatus?.isLunchExtended ? 'text-red-500' : 'text-emerald-500'}`}>
                                            {device.attendanceStatus?.actualLunchDuration}m {device.attendanceStatus?.isLunchExtended && <span className="text-[10px] bg-red-100 dark:bg-red-900/30 px-1 rounded ml-1">EXCESO</span>}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* MVP: Desglose de Score */}
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                        <div className="flex justify-between items-center mb-2"><h4 className="font-bold">{t('scoreBreakdown')}</h4><span className="text-2xl font-bold text-red-500">{device.riskScore}</span></div>
                        <div className="space-y-1 text-sm">
                            {device.riskFactors && device.riskFactors.length > 0 ?
                                device.riskFactors.map((f: string, i: number) => <div key={i} className="text-red-500 flex items-center gap-2"><AlertTriangle className="w-3 h-3" />{f}</div>) :
                                <div className="text-emerald-500 flex items-center gap-2"><CheckCircle className="w-3 h-3" /> Sin factores de riesgo detectados.</div>
                            }
                        </div>
                    </div>

                    {/* TABS */}
                    <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                        <button onClick={() => setActiveDetailTab('rules')} className={`flex-1 py-1.5 text-xs font-bold rounded ${activeDetailTab === 'rules' ? 'bg-white dark:bg-slate-600 shadow' : ''}`}>Reglas</button>
                        <button onClick={() => setActiveDetailTab('processes')} className={`flex-1 py-1.5 text-xs font-bold rounded ${activeDetailTab === 'processes' ? 'bg-white dark:bg-slate-600 shadow' : ''}`}>{t('processes')}</button>
                        <button onClick={() => setActiveDetailTab('connections')} className={`flex-1 py-1.5 text-xs font-bold rounded ${activeDetailTab === 'connections' ? 'bg-white dark:bg-slate-600 shadow' : ''}`}>{t('connections')}</button>
                    </div>

                    {activeDetailTab === 'rules' && (
                        <div className="space-y-2 text-sm opacity-80">
                            <p>{t('ruleVolume')}</p><p>{t('ruleDest')}</p><p>{t('ruleProc')}</p><p>{t('rulePort')}</p><p>{t('ruleCloud')}</p>
                        </div>
                    )}

                    {activeDetailTab === 'processes' && device.topProcesses && device.topProcesses.map((p: any, i: number) => (
                        <div key={i} className="flex justify-between text-sm p-2 border-b dark:border-slate-700 items-center">
                            <div><span className="font-bold">{p.name}</span> <span className="text-xs opacity-60">(PID: {p.pid})</span></div>
                            <span className="font-mono text-xs">Up {(p.bytesSent / 1e6).toFixed(1)}MB</span>
                        </div>
                    ))}

                    {activeDetailTab === 'connections' && device.connections && device.connections.map((c: any, i: number) => {
                        const confidenceValue = clampConfidence(c.confidence ?? c.dataConfidence, c.isEstimated ? 0.2 : 1);
                        const confidencePct = Math.round(confidenceValue * 100);
                        const lowConfidence = c.isEstimated || confidenceValue < 0.5;
                        return (
                            <div key={i} className="flex justify-between text-sm p-2 border-b dark:border-slate-700 items-center">
                                <div>
                                    <span className="font-bold">{c.domain}</span>
                                    <span className="text-xs opacity-60"> ({c.remoteIp}:{c.port})</span>
                                    {c.processName && (
                                        <div className="text-[10px] text-slate-400">{c.processName}{c.pid ? ` (${c.pid})` : ''}</div>
                                    )}
                                    <div className="text-[10px] text-slate-400">{t('connectionConfidence')}: {confidencePct}%</div>
                                </div>
                                <div className="flex items-center gap-2">
                                    {c.isNew && <span className="text-[10px] bg-amber-100 text-amber-800 px-1 rounded font-bold" title={t('new')}>{t('new')}</span>}
                                    {lowConfidence && (
                                        <span className="text-[10px] bg-slate-200 text-slate-700 px-1 rounded font-bold" title={c.isEstimated ? t('estimated') : t('lowConfidence')}>
                                            {c.isEstimated ? t('estimated') : t('lowConfidence')}
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
