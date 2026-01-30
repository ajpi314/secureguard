import React from 'react';
import { Shield, Check } from 'lucide-react';

interface ConsentScreenProps {
    onAccept: () => void;
    t: (key: string) => string;
    theme: 'light' | 'dark';
}

export const ConsentScreen = ({ onAccept, t, theme }: ConsentScreenProps) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm">
            <div className="w-full max-w-2xl bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-8 animate-fadeIn border border-slate-200 dark:border-slate-700">
                <div className="flex flex-col items-center text-center space-y-6">
                    <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                        <Shield className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                    </div>

                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                        {t('consentTitle') || 'Consentimiento de Monitoreo Corporativo'}
                    </h1>

                    <div className="text-left space-y-4 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/50 p-6 rounded-xl border border-slate-200 dark:border-slate-700 max-h-60 overflow-y-auto text-sm">
                        <p><strong>1. Propósito:</strong> {t('consentPurpose') || 'Este dispositivo es propiedad de la empresa y está sujeto a monitoreo de seguridad para prevenir fugas de información y asegurar el cumplimiento de las políticas corporativas.'}</p>
                        <p><strong>2. Alcance:</strong> {t('consentScope') || 'Se monitoreará la actividad de red, procesos en ejecución y archivos accedidos durante el horario laboral establecido.'}</p>
                        <p><strong>3. Privacidad:</strong> {t('consentPrivacy') || 'La información recolectada será utilizada estrictamente para fines de seguridad y auditoría. No se monitoreará contenido personal privado fuera del alcance de seguridad.'}</p>
                        <p><strong>4. Aceptación:</strong> {t('consentAcceptance') || 'Al continuar, usted acepta estas condiciones de uso y monitoreo.'}</p>
                    </div>

                    <button
                        onClick={onAccept}
                        className="w-full md:w-auto px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg hover:shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
                    >
                        <Check className="w-5 h-5" />
                        {t('acceptContinue') || 'Aceptar y Continuar'}
                    </button>

                    <p className="text-xs text-slate-400">
                        ID: {new Date().getFullYear()}-CORP-SEC-POLICY-1.0
                    </p>
                </div>
            </div>
        </div>
    );
};
