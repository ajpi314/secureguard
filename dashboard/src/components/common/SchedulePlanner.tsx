import React from 'react';
import { CompanySchedule, ScheduleDay, Language } from '../../types';

const DAY_LABELS: Record<Language, Record<string, string>> = {
    es: { Mon: 'Lun', Tue: 'Mar', Wed: 'Mié', Thu: 'Jue', Fri: 'Vie', Sat: 'Sáb', Sun: 'Dom' },
    en: { Mon: 'Mon', Tue: 'Tue', Wed: 'Wed', Thu: 'Thu', Fri: 'Fri', Sat: 'Sat', Sun: 'Sun' },
    pt: { Mon: 'Seg', Tue: 'Ter', Wed: 'Qua', Thu: 'Qui', Fri: 'Sex', Sat: 'Sáb', Sun: 'Dom' }
};

export const SchedulePlanner = ({ schedule, onChange, t, language, readOnly }: { schedule: CompanySchedule | null; onChange: (next: CompanySchedule) => void; t: any; language: Language; readOnly: boolean; }) => {

    if (!schedule) return null;

    const labels = DAY_LABELS[language] || DAY_LABELS.es;

    const updateDay = (dayId: string, changes: Partial<ScheduleDay>) => {
        const nextDays = (schedule.days || []).map(day => day.id === dayId ? { ...day, ...changes } : day);
        onChange({ ...schedule, days: nextDays });
    };

    const updateField = (field: 'timezone' | 'toleranceMinutes' | 'lunchToleranceMinutes', value: string | number) => {
        onChange({ ...schedule, [field]: value });
    };

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">{t('timezone')}</label>
                    <input
                        type="text"
                        value={schedule.timezone}
                        onChange={(e) => updateField('timezone', e.target.value)}
                        disabled={readOnly}
                        className="w-full p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm disabled:opacity-60"
                    />
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">{t('toleranceMinutes')}</label>
                    <input
                        type="number"
                        min={0}
                        value={schedule.toleranceMinutes}
                        onChange={(e) => updateField('toleranceMinutes', Number(e.target.value))}
                        disabled={readOnly}
                        className="w-full p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm disabled:opacity-60"
                    />
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">{t('lunchToleranceMinutes')}</label>
                    <input
                        type="number"
                        min={0}
                        value={schedule.lunchToleranceMinutes}
                        onChange={(e) => updateField('lunchToleranceMinutes', Number(e.target.value))}
                        disabled={readOnly}
                        className="w-full p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm disabled:opacity-60"
                    />
                </div>
            </div>
            <div className="overflow-x-auto">
                <div className="min-w-[680px] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div className="grid grid-cols-6 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-500 uppercase tracking-wide px-3 py-2">
                        <span>{'Día'}</span>
                        <span>Inicio</span>
                        <span>Fin</span>
                        <span>{'Colación'}</span>
                        <span>Min</span>
                        <span>Activo</span>
                    </div>

                    {(schedule.days || []).map(day => (
                        <div key={day.id} className="grid grid-cols-6 items-center px-3 py-2 text-sm border-t border-slate-200 dark:border-slate-700">
                            <span className="font-semibold">{labels[day.id] || day.id}</span>
                            <input
                                type="time"
                                value={day.shiftStart}
                                onChange={(e) => updateDay(day.id, { shiftStart: e.target.value })}
                                disabled={readOnly || !day.enabled}
                                className="w-full rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs disabled:opacity-50"
                            />
                            <input
                                type="time"
                                value={day.shiftEnd}
                                onChange={(e) => updateDay(day.id, { shiftEnd: e.target.value })}
                                disabled={readOnly || !day.enabled}
                                className="w-full rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs disabled:opacity-50"
                            />
                            <input
                                type="time"
                                value={day.lunchStart}
                                onChange={(e) => updateDay(day.id, { lunchStart: e.target.value })}
                                disabled={readOnly || !day.enabled}
                                className="w-full rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs disabled:opacity-50"
                            />
                            <input
                                type="number"
                                min={0}
                                value={day.lunchDuration}
                                onChange={(e) => updateDay(day.id, { lunchDuration: Number(e.target.value) })}
                                disabled={readOnly || !day.enabled}
                                className="w-full rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs disabled:opacity-50"
                            />
                            <div className="flex justify-center">
                                <input
                                    type="checkbox"
                                    checked={day.enabled}
                                    onChange={(e) => updateDay(day.id, { enabled: e.target.checked })}
                                    disabled={readOnly}
                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
