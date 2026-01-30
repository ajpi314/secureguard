import React, { useState } from 'react';
import { apiPost } from '../services/api';

export const ForgotPasswordScreen = ({ t, theme }: any) => {
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setStatus('loading');
        try {
            await apiPost('/api/auth/forgot-password', { email });
            setStatus('success');
        } catch (err) {
            setStatus('error');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-lg shadow-xl p-8">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Recuperar Contraseña</h2>
                {status === 'success' ? (
                    <div className="text-center">
                        <p className="text-green-600 mb-4">Se ha enviado un correo con las instrucciones.</p>
                        <a href="/" className="text-indigo-600 hover:underline">Volver al inicio</a>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <p className="text-slate-600 dark:text-slate-300 text-sm">Ingresa tu correo para recibir un enlace de recuperación.</p>
                        <input
                            type="email"
                            required
                            className="w-full px-4 py-2 border rounded dark:bg-slate-900 dark:text-white dark:border-slate-700"
                            placeholder="nombre@empresa.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                        {status === 'error' && <p className="text-red-500 text-sm">No se pudo enviar el correo. Verifica que sea correcto.</p>}
                        <button
                            type="submit"
                            disabled={status === 'loading'}
                            className="w-full py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50"
                        >
                            {status === 'loading' ? 'Enviando...' : 'Enviar enlace'}
                        </button>
                        <div className="text-center mt-4">
                            <a href="/" className="text-sm text-slate-500 hover:text-slate-700">Cancelar</a>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};
