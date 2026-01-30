import React, { useState } from 'react';
import { apiPost } from '../services/api';

export const ResetPasswordScreen = ({ t }: any) => {
    const [password, setPassword] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const token = new URLSearchParams(window.location.search).get('token');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!token) return;
        setStatus('loading');
        try {
            await apiPost('/api/auth/reset-password', { token, newPassword: password });
            setStatus('success');
        } catch (err) {
            setStatus('error');
        }
    };

    if (!token) return <div className="p-8 text-center text-red-500">Token inválido o expirado.</div>;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-lg shadow-xl p-8">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Nueva Contraseña</h2>
                {status === 'success' ? (
                    <div className="text-center">
                        <p className="text-green-600 mb-4">Contraseña actualizada correctamente.</p>
                        <a href="/" className="text-indigo-600 hover:underline">Iniciar Sesión</a>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <p className="text-slate-600 dark:text-slate-300 text-sm">Ingresa tu nueva contraseña.</p>
                        <input
                            type="password"
                            required
                            className="w-full px-4 py-2 border rounded dark:bg-slate-900 dark:text-white dark:border-slate-700"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                        {status === 'error' && <p className="text-red-500 text-sm">Error restableciendo la clave. El token puede haber expirado.</p>}
                        <button
                            type="submit"
                            disabled={status === 'loading'}
                            className="w-full py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50"
                        >
                            {status === 'loading' ? 'Guardando...' : 'Cambiar Contraseña'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};
