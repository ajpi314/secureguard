import React, { useState } from 'react';
import { FileText, Check } from 'lucide-react';
import { Theme } from '../types';

export const ConsentScreen = ({ onAccept, t, theme }: { onAccept: () => void; t: any; theme: Theme }) => {
    const [checked, setChecked] = useState(false);
    const titleId = 'consent-title';
    const bodyId = 'consent-body';

    const cardBg = theme === 'dark' ? 'bg-slate-800 text-white border-slate-700' : 'bg-white text-slate-900 border-slate-200';
    const panelBg = theme === 'dark' ? 'bg-slate-900 text-slate-300 border-slate-700' : 'bg-slate-50 text-slate-700 border-slate-200';
    const iconBg = theme === 'dark' ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-600';
    const backdrop = theme === 'dark' ? 'bg-slate-900/90' : 'bg-white/90';

    return (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${backdrop}`}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={bodyId}
                className={`max-w-lg w-full rounded-2xl shadow-2xl p-8 border animate-slideUp ${cardBg}`}
            >
                <div className="flex flex-col items-center text-center mb-6">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${iconBg}`}>
                        <FileText className="w-8 h-8" />
                    </div>
                    <h2 id={titleId} className="text-2xl font-bold">{t('consentTitle')}</h2>
                </div>

                <div id={bodyId} className={`p-4 rounded-lg border mb-6 text-sm h-40 overflow-y-auto ${panelBg}`}>
                    <p>{t('consentText')}</p>
                    <ul className="list-disc pl-5 mt-2 space-y-1">
                        <li>Tráfico de Red y Dirección IP</li>
                        <li>Procesos y Aplicaciones Activas</li>
                        <li>Actividad de Archivos (Subidas/Descargas)</li>
                        <li>Duración de Sesión y Tiempo de Inactividad</li>
                    </ul>
                </div>

                <div
                    className={`flex items-center gap-3 mb-6 p-3 rounded-lg cursor-pointer ${theme === 'dark' ? 'hover:bg-slate-700/50' : 'hover:bg-slate-100'
                        }`}
                    onClick={() => setChecked(!checked)}
                >
                    <div
                        className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${checked ? 'bg-blue-600 border-blue-600' : 'border-slate-400'
                            }`}
                    >
                        {checked && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <label className="text-sm cursor-pointer select-none">He leido y acepto los terminos de monitoreo.</label>
                </div>

                <button
                    onClick={onAccept}
                    disabled={!checked}
                    className={`w-full py-3 rounded-xl font-bold text-white transition-all ${checked ? 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/30' : 'bg-slate-400 cursor-not-allowed'
                        }`}
                >
                    {t('accept')}
                </button>
            </div>
        </div>
    );
};
