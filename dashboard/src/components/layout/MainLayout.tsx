import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Shield, Activity, AlertTriangle, FileSpreadsheet, ClipboardCheck, Users, Server, Settings as SettingsIcon, LogOut, Menu, Building, Signal, Eye, EyeOff } from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';

export const MainLayout = ({
    children,
    theme,
    toggleTheme,
    t,
    currentUser,
    handleLogout,
    isSidebarOpen,
    setSidebarOpen,
    orgs,
    currentOrgId,
    handleOrgChange,
    isSuperAdmin,
    isPrintMode,
    setIsPrintMode,
    privacyMode,
    setPrivacyMode,
    isOrgAdmin,
    canViewAudit
}: any) => {
    const navigate = useNavigate();
    const location = useLocation();
    const isActive = (path: string) => location.pathname === path;

    return (
        <div className={`flex h-screen bg-slate-100 dark:bg-slate-900 transition-colors duration-300 overflow-hidden ${theme}`}>
            {!isPrintMode && (
                <aside className={`w-64 ${theme === 'dark' ? 'bg-slate-900 text-white' : 'bg-white text-slate-900 border-r border-slate-200'} flex flex-col transition-all ${isSidebarOpen ? '' : '-ml-64'} z-20 relative no-print`}>
                    <div className="p-4 border-b border-slate-800 flex items-center gap-2"><Shield className="w-6 h-6 text-indigo-500" /><span className="font-bold">SecureGuard</span></div>
                    <nav className="flex-1 p-4 space-y-1">
                        <button onClick={() => navigate('/overview')} className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium ${isActive('/overview') ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}><Activity className="w-5 h-5" /> {t('dashboard')}</button>
                        <button onClick={() => navigate('/alerts')} className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium ${isActive('/alerts') ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}><AlertTriangle className="w-5 h-5" /> {t('alerts')}</button>
                        <button onClick={() => navigate('/reports')} className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium ${isActive('/reports') ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}><FileSpreadsheet className="w-5 h-5" /> {t('reports')}</button>
                        {canViewAudit && (
                            <button onClick={() => navigate('/audit')} className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium ${isActive('/audit') ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}><ClipboardCheck className="w-5 h-5" /> {t('auditTrail')}</button>
                        )}
                        {(isOrgAdmin || currentUser?.role === 'HR') && (
                            <button onClick={() => navigate('/people')} className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium ${isActive('/people') ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}><Users className="w-5 h-5" /> {t('people')}</button>
                        )}
                        <button onClick={() => navigate('/devices')} className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium ${isActive('/devices') ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}><Server className="w-5 h-5" /> {t('devices')}</button>
                        <button onClick={() => navigate('/settings')} className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium ${isActive('/settings') ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}><SettingsIcon className="w-5 h-5" /> {t('settings')}</button>
                    </nav>
                    <div className="p-4 border-t border-slate-800">
                        <div className="mb-2 px-2 text-xs text-slate-500">Logueado como: <br /><strong className="text-white">{currentUser?.role}</strong></div>
                        <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-400 hover:text-white hover:bg-red-500/20 rounded transition-colors"><LogOut className="w-4 h-4" /> {t('logout')}</button>
                    </div>
                </aside>
            )}

            <main className={`flex-1 flex flex-col min-w-0 min-h-0 transition-colors duration-300 relative z-10 ${isPrintMode ? 'bg-white dark:bg-white text-black dark:text-black' : ''}`}>
                {!isPrintMode && (
                    <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 py-3 px-6 flex justify-between items-center gap-4 shadow-sm no-print">
                        <button onClick={() => setSidebarOpen(!isSidebarOpen)} aria-label="Toggle sidebar"><Menu className="w-6 h-6 text-slate-500" /></button>
                        <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400 flex-wrap justify-end">
                            <div className="flex items-center gap-2">
                                <Building className="w-4 h-4 text-indigo-500" />
                                <select
                                    value={currentOrgId}
                                    onChange={(e) => handleOrgChange(e.target.value)}
                                    disabled={!isSuperAdmin}
                                    aria-label="Organization selector"
                                    className="bg-transparent border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-sm text-slate-700 dark:text-slate-200 disabled:opacity-60"
                                >
                                    {orgs.map((org: any) => (
                                        <option key={org.id} value={org.id}>{org.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 hidden sm:block"></div>
                            <span className="flex items-center gap-1"><Signal className="w-3 h-3 text-emerald-500 animate-pulse" /> Online</span>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setPrivacyMode(!privacyMode)}
                                    className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 shadow flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
                                    title="Privacy mode"
                                >
                                    {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                                <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
                            </div>
                        </div>
                    </header>
                )}
                {isPrintMode && (
                    <div className="bg-indigo-600 text-white p-2 text-center text-sm font-bold flex justify-between px-6 items-center shadow-lg no-print">
                        <span>CONFIDENTIAL - INTERNAL USE ONLY</span>
                        <button onClick={() => setIsPrintMode(false)} className="bg-white text-indigo-600 px-3 py-1 rounded text-xs hover:bg-indigo-50 transition-colors">Exit Print Mode</button>
                    </div>
                )}
                <div className="flex-1 overflow-y-auto p-6 relative">
                    {children}
                </div>
            </main>
        </div>
    );
};
