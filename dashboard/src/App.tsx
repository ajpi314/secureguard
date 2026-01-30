import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';

// Layout
import { MainLayout } from './components/layout/MainLayout';
import { LoginScreen } from './pages/LoginScreen';
import { ForgotPasswordScreen } from './pages/ForgotPasswordScreen';
import { ResetPasswordScreen } from './pages/ResetPasswordScreen';
import { ConsentScreen } from './pages/ConsentScreen';

// Core Components
import { ToastContainer } from './components/common/ToastContainer';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AlertDetailPanel } from './components/alerts/AlertDetailPanel';
import { DeviceDetailPanel } from './components/devices/DeviceDetailPanel';

// Lazy Loaded Pages
const Overview = lazy(() => import('./pages/Overview').then(module => ({ default: module.Overview })));
const Alerts = lazy(() => import('./pages/Alerts').then(module => ({ default: module.Alerts })));
const Reports = lazy(() => import('./pages/Reports').then(module => ({ default: module.Reports })));
const Audit = lazy(() => import('./pages/Audit').then(module => ({ default: module.Audit })));
const People = lazy(() => import('./pages/People').then(module => ({ default: module.People })));
const Devices = lazy(() => import('./pages/Devices').then(module => ({ default: module.Devices })));
const Settings = lazy(() => import('./pages/Settings').then(module => ({ default: module.Settings })));
const Employee = lazy(() => import('./pages/Employee').then(module => ({ default: module.Employee })));

// Loading Component (Temporary until Skeleton is separate)
const PageLoader = () => (
    <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
    </div>
);

// Services, Hooks, Utils
import { useSecuritySystem } from './hooks/useSecuritySystem';
import { useAdminOperations } from './hooks/useAdminOperations';
import { useToastSystem } from './hooks/useToastSystem';
import { usePersistedState } from './hooks/usePersistedState';
import { ThemeContext } from './contexts/ThemeContext';
import { LanguageContext } from './contexts/LanguageContext';
import { apiPost, apiGet, USE_MOCKS, setAuthToken } from './services/api';
import { MockBackendService } from './services/mockBackend';
import { CompanyPolicyConfig, CompanySchedule, User, Organization, DestinationEntry, DeletedUser, AlertStatus, Alert, Language, AlertRecipient } from './types';
import { maskValue as defaultMaskValue } from './utils/masking';
import { normalizeUser } from './utils/normalizers';
import { TRANSLATIONS } from './constants/translations';

export default function App() {
    const [theme, setTheme] = usePersistedState<'light' | 'dark'>('theme', 'light');
    const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

    // Language State
    const [language, setLanguage] = usePersistedState<Language>('language', 'es');
    const t = useCallback((key: string) => {
        return (TRANSLATIONS as any)[language]?.[key] || key;
    }, [language]);

    // Auth State
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isSidebarOpen, setSidebarOpen] = useState(true);
    const [isPrintMode, setIsPrintMode] = useState(false);
    const [showConsent, setShowConsent] = useState(false);
    const [privacyMode, setPrivacyMode] = useState(false);

    // Admin State & Data
    const [currentOrgId, setCurrentOrgId] = useState<string>('');
    const [orgs, setOrgs] = useState<Organization[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [deletedUsers, setDeletedUsers] = useState<DeletedUser[]>([]);
    const [analysts, setAnalysts] = useState<User[]>([]);
    const [policyConfig, setPolicyConfig] = useState<CompanyPolicyConfig | null>(null);
    const [companySchedule, setCompanySchedule] = useState<CompanySchedule | null>(null);
    const [destinations, setDestinations] = useState<DestinationEntry[]>([]);
    const [alertRecipients, setAlertRecipients] = useState<AlertRecipient[]>([]);
    const [isTeamsConnected, setIsTeamsConnected] = useState(false);
    const [auditEvents, setAuditEvents] = useState<any[]>([]);
    const [consentLog, setConsentLog] = useState<any[]>([]);

    const [refreshTick, setRefreshTick] = useState(0);

    const handleLogout = useCallback(() => {
        setIsAuthenticated(false);
        setCurrentUser(null);
        setToken(null);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        setAuthToken(null);
    }, []);

    // Hooks
    const { toasts, addToast, removeToast } = useToastSystem();
    const {
        devices, alerts, updateAlertStatus, assignAlert, updateDeviceSchedule, policies, togglePolicy,
        telemetry, deviceTelemetry, loadDeviceTelemetry, telemetryLoadingId, outboxEntries, outboxSummary,
        retryOutboxEntry, isLoadingData, isRefreshing, lastUpdatedAt, refreshNow, auditLogs
    } = useSecuritySystem(isAuthenticated, currentOrgId, addToast, handleLogout);

    const {
        createUser, deleteUser, saveCompany, rotateCompanyKey, updatePolicyConfig, updateCompanySchedule,
        updateDestination, reloadDestinations, updateReportConfig, addAlertRecipients, removeAlertRecipient,
        testWebhook
    } = useAdminOperations(currentOrgId, addToast, () => setRefreshTick(p => p + 1));

    // Selection State
    const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
    const [selectedDevice, setSelectedDevice] = useState<any | null>(null);
    const selectedAlertDevice = useMemo(() =>
        selectedAlert ? devices.find(d => d.id === selectedAlert.deviceId) : null
        , [selectedAlert, devices]);

    // Derived User/Role
    const isSuperAdmin = currentUser?.role === 'SUPERADMIN';
    const isOrgAdmin = currentUser?.role === 'ADMIN' || isSuperAdmin;
    const canViewAudit = isOrgAdmin;

    // Privacy Masking
    const maskValue = useCallback((value: string | undefined | null) => {
        if (!value) return '';
        if (!privacyMode) return value;
        return defaultMaskValue(value);
    }, [privacyMode]);

    // Initial Load & Auth Restoration
    useEffect(() => {
        const storedToken = localStorage.getItem('auth_token');
        if (storedToken) {
            if (USE_MOCKS) {
                const user = JSON.parse(localStorage.getItem('auth_user') || 'null');
                if (user) {
                    setCurrentUser(user);
                    setToken(storedToken);
                    setIsAuthenticated(true);
                    if (user.role === 'USER') {
                        const hasConsented = localStorage.getItem('consent_accepted');
                        if (!hasConsented) setShowConsent(true);
                    }
                }
            } else {
                setToken(storedToken);
                setAuthToken(storedToken);
                const storedUser = JSON.parse(localStorage.getItem('auth_user') || 'null');
                if (storedUser) {
                    setCurrentUser(storedUser);
                    setIsAuthenticated(true);
                    if (storedUser.role === 'USER') {
                        const hasConsented = localStorage.getItem('consent_accepted');
                        if (!hasConsented) setShowConsent(true);
                    }
                }
            }
        }
    }, []);

    // Load Orgs & Users
    const handleShareToTeams = (alertId: string) => {
        if (!isTeamsConnected) {
            // addToast("Conecta Teams en configuración.", 'warning');
            return;
        }
        // addToast(`Alerta ${alertId} enviada a #security-ops`, 'success');
        // logAudit('alert_share_teams', `alert=${alertId}`);
    };

    useEffect(() => {
        if (!isAuthenticated) return;
        const loadOrgData = async () => {
            try {
                // Load Orgs
                let orgList: Organization[] = [];
                if (USE_MOCKS) {
                    orgList = await MockBackendService.getOrgs();
                } else {
                    const resp = await apiGet('/api/companies');
                    orgList = resp.companies || [];
                }
                setOrgs(orgList);
                const activeOrgId = currentOrgId || (orgList.length > 0 ? orgList[0].id : '');
                if (!currentOrgId && activeOrgId) {
                    setCurrentOrgId(activeOrgId);
                }

                if (activeOrgId) {
                    // Load Users
                    let userList: User[] = [];
                    if (USE_MOCKS) {
                        userList = (await MockBackendService.getUsers(activeOrgId)) as User[];
                    } else {
                        const resp = await apiGet(`/api/users?companyId=${activeOrgId}`);
                        userList = (resp.users || []).map(normalizeUser);
                    }
                    setUsers(userList);
                    setAnalysts(userList.filter(u => u.role !== 'USER'));

                    // Load Deleted Users & Configs
                    if (isOrgAdmin) {
                        if (USE_MOCKS) {
                            setDeletedUsers((await MockBackendService.getDeletedUsers(activeOrgId)) as DeletedUser[]);
                            setPolicyConfig(await MockBackendService.getPolicyConfig(activeOrgId));
                            setCompanySchedule(await MockBackendService.getCompanySchedule(activeOrgId));
                            setDestinations(await MockBackendService.getDestinations(activeOrgId));
                            const selectedOrg = orgList.find((org) => org.id === activeOrgId);
                            const recipientEmails = `${selectedOrg?.alertRecipients || ''}`
                                .split(/[,;\s]+/)
                                .map((entry) => entry.trim().toLowerCase())
                                .filter(Boolean);
                            setAlertRecipients(recipientEmails.map((email) => ({ email })));
                        } else {
                            try {
                                const delResp = await apiGet(`/api/users/deleted?companyId=${activeOrgId}`);
                                setDeletedUsers(delResp.users || []);
                            } catch (e) { }
                            try {
                                const pConf = await apiGet(`/api/company-policies?companyId=${encodeURIComponent(activeOrgId)}`);
                                setPolicyConfig(pConf);
                            } catch (e) { }
                            try {
                                const sched = await apiGet(`/api/companies/${encodeURIComponent(activeOrgId)}/schedule`);
                                setCompanySchedule(sched.schedule || sched);
                            } catch (e) { }
                            try {
                                const destResp = await apiGet(`/api/destinations?companyId=${activeOrgId}&limit=100`);
                                setDestinations(destResp.destinations || []);
                            } catch (e) { }
                            try {
                                const recResp = await apiGet(`/api/companies/${encodeURIComponent(activeOrgId)}/alert-recipients`);
                                setAlertRecipients(recResp.recipients || []);
                            } catch (e) {
                                setAlertRecipients([]);
                            }
                        }
                    }
                }
            } catch (err) {
                console.error("Error loading org data", err);
            }
        };
        loadOrgData();
    }, [isAuthenticated, currentOrgId, isOrgAdmin, refreshTick, refreshNow]);

    const [isLoggingIn, setIsLoggingIn] = useState(false);

    const handleLogin = async (email: string, pass: string) => {
        setIsLoggingIn(true);
        try {
            if (USE_MOCKS) {
                const { user, token } = await MockBackendService.login(email, pass);
                localStorage.setItem('auth_token', token);
                localStorage.setItem('auth_user', JSON.stringify(user));
                setToken(token);
                setCurrentUser(user as unknown as User);
                setIsAuthenticated(true);
                addToast(`Bienvenido ${user.name}`, 'success');
                if (user.role === 'USER') setShowConsent(true);
            } else {
                const resp = await apiPost('/api/auth/login', { email, password: pass });
                const { user, token } = resp;
                setAuthToken(token);
                localStorage.setItem('auth_token', token);
                // Ensure role normalization if needed
                if (!user.role) user.role = 'USER';
                localStorage.setItem('auth_user', JSON.stringify(user));
                setToken(token);
                setCurrentUser(user as unknown as User);
                setIsAuthenticated(true);
                if (user.role === 'USER') {
                    const hasConsented = localStorage.getItem('consent_accepted');
                    if (!hasConsented) setShowConsent(true);
                }
            }
        } catch (err) {
            addToast("Credenciales inválidas", 'error');
        } finally {
            setIsLoggingIn(false);
        }
    };

    const handleAcceptConsent = () => {
        setShowConsent(false);
        localStorage.setItem('consent_accepted', 'true');
        if (currentUser) {
            logAudit('CONSENT_ACCEPTED', 'User accepted monitoring policy');
        }
    };

    const handleSelectAlert = (alert: Alert) => {
        setSelectedDevice(null);
        setSelectedAlert(alert);
        if (alert.deviceId) loadDeviceTelemetry(alert.deviceId);
    };

    const handleSelectDevice = (device: any) => {
        setSelectedAlert(null);
        setSelectedDevice(device);
        if (device.id) loadDeviceTelemetry(device.id);
    };

    const logAudit = (action: string, meta?: string) => {
        if (!currentUser) return;
        const event = { id: `evt-${Date.now()}`, ts: Date.now(), actor: currentUser.email, action, meta };
        setAuditEvents(prev => [event, ...prev]);
    };

    const [searchQuery, setSearchQuery] = useState("");

    // Handle public routes
    const path = window.location.pathname;
    if (path === '/forgot-password') return <ForgotPasswordScreen t={t} theme={theme} />;
    if (path === '/reset-password') return <ResetPasswordScreen t={t} />;

    if (!isAuthenticated) return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            <LanguageContext.Provider value={{ language, setLanguage, t }}>
                <LoginScreen t={t} onLogin={handleLogin} isLoading={isLoggingIn} theme={theme} />
                <ToastContainer toasts={toasts} removeToast={removeToast} />
            </LanguageContext.Provider>
        </ThemeContext.Provider>
    );

    if (showConsent) return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            <ConsentScreen onAccept={handleAcceptConsent} t={t} theme={theme} />
        </ThemeContext.Provider>
    );

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            <LanguageContext.Provider value={{ language, setLanguage, t }}>
                <ErrorBoundary>
                    <Router>
                        {currentUser?.role === 'USER' ? (
                            <Suspense fallback={<PageLoader />}>
                                <Employee
                                    currentUser={currentUser}
                                    device={devices.find(d => d.assignedUserId === currentUser.id)}
                                    alerts={alerts}
                                    t={t}
                                    onLogout={handleLogout}
                                    maskValue={maskValue}
                                />
                            </Suspense>
                        ) : (
                            <MainLayout
                                theme={theme} toggleTheme={toggleTheme} t={t}
                                currentUser={currentUser} handleLogout={handleLogout}
                                isSidebarOpen={isSidebarOpen} setSidebarOpen={setSidebarOpen}
                                orgs={orgs} currentOrgId={currentOrgId} handleOrgChange={setCurrentOrgId}
                                isSuperAdmin={isSuperAdmin} isOrgAdmin={isOrgAdmin} canViewAudit={canViewAudit}
                                isPrintMode={isPrintMode} setIsPrintMode={setIsPrintMode}
                                privacyMode={privacyMode} setPrivacyMode={setPrivacyMode}
                            >
                                <Suspense fallback={<PageLoader />}>
                                    <Routes>
                                        <Route path="/" element={<Navigate to="/overview" replace />} />
                                        <Route path="/overview" element={
                                            <Overview
                                                devices={devices} alerts={alerts} telemetry={telemetry}
                                                t={t} isTeamsConnected={isTeamsConnected}
                                                onUpdateAlertStatus={(id, status) => updateAlertStatus(id, status, currentUser?.email || 'admin')}
                                                onSelectAlert={handleSelectAlert}
                                                maskValue={maskValue} isLoading={isLoadingData}
                                            />
                                        } />
                                        <Route path="/alerts" element={
                                            <Alerts
                                                alerts={alerts} devices={devices} t={t} analysts={analysts}
                                                onAssignAlert={assignAlert} onSelectAlert={handleSelectAlert}
                                                onUpdateAlertStatus={updateAlertStatus} currentUser={currentUser}
                                                onAuditExport={logAudit} maskValue={maskValue} isLoading={isLoadingData}
                                                lastUpdatedAt={lastUpdatedAt} onRefresh={refreshNow} isRefreshing={isRefreshing}
                                                outboxEntries={outboxEntries} outboxSummary={outboxSummary}
                                            />
                                        } />
                                        <Route path="/devices" element={
                                            <Devices
                                                devices={devices} searchQuery={searchQuery} t={t}
                                                onSelectDevice={handleSelectDevice} maskValue={maskValue}
                                                isLoading={isLoadingData} policyConfig={policyConfig}
                                                onSearch={setSearchQuery}
                                            />
                                        } />
                                        <Route path="/settings" element={
                                            <Settings
                                                policies={policies} t={t}
                                                isTeamsConnected={isTeamsConnected}
                                                toggleTeamsConnection={() => setIsTeamsConnected(p => !p)}
                                                addToast={addToast} userRole={currentUser.role}
                                                orgs={orgs} currentOrgId={currentOrgId} onOrgChange={setCurrentOrgId}
                                                policyConfig={policyConfig} onUpdatePolicyConfig={updatePolicyConfig}
                                                schedule={companySchedule} onUpdateSchedule={updateCompanySchedule}
                                                language={language} auditEvents={auditLogs} consentLog={consentLog}
                                                maskValue={maskValue} onAuditExport={logAudit}
                                                users={users} deletedUsers={deletedUsers} devices={devices}
                                                onSaveCompany={saveCompany} onRotateCompanyKey={rotateCompanyKey}
                                                onCreateUser={createUser} onDeleteUser={deleteUser}
                                                alertRecipients={alertRecipients}
                                                onAddAlertRecipients={addAlertRecipients}
                                                onRemoveAlertRecipient={removeAlertRecipient}
                                                destinations={destinations} onUpdateDestination={updateDestination}
                                                onReloadDestinations={reloadDestinations} onUpdateReportConfig={updateReportConfig}
                                                onTestWebhook={testWebhook}
                                            />
                                        } />
                                        <Route path="/reports" element={<Reports alerts={alerts} devices={devices} t={t} maskValue={maskValue} />} />
                                        <Route path="/audit" element={<Audit auditEvents={auditEvents} t={t} maskValue={maskValue} onAuditExport={logAudit} />} />
                                        <Route path="/people" element={<People devices={devices} t={t} onSelectDevice={handleSelectDevice} userRole={currentUser.role} maskValue={maskValue} />} />

                                        <Route path="*" element={<Navigate to="/overview" replace />} />
                                    </Routes>
                                </Suspense>

                                {/* Modals */}
                                {selectedAlert && (
                                    <AlertDetailPanel
                                        alert={selectedAlert}
                                        device={selectedAlertDevice}
                                        t={t}
                                        analysts={analysts}
                                        telemetry={selectedAlert.deviceId ? deviceTelemetry[selectedAlert.deviceId] : []}
                                        isTelemetryLoading={telemetryLoadingId === selectedAlert.deviceId}
                                        outboxEntries={outboxEntries}
                                        onRetryOutbox={retryOutboxEntry}
                                        onAssignAlert={assignAlert}
                                        onUpdateAlertStatus={(id, status) => updateAlertStatus(id, status, currentUser?.email || 'admin')}
                                        onClose={() => setSelectedAlert(null)}
                                        onOpenDevice={handleSelectDevice}
                                        currentUser={currentUser}
                                        maskValue={maskValue}
                                        onAuditExport={logAudit}
                                        isTeamsConnected={isTeamsConnected}
                                        onShareToTeams={handleShareToTeams}
                                    />
                                )}
                                {selectedDevice && (
                                    <DeviceDetailPanel
                                        device={selectedDevice}
                                        t={t}
                                        onClose={() => setSelectedDevice(null)}
                                        isOrgAdmin={isOrgAdmin}
                                        currentUser={currentUser}
                                        onUpdateSchedule={updateDeviceSchedule}
                                        maskValue={maskValue}
                                    />
                                )}
                            </MainLayout>
                        )}
                        <ToastContainer toasts={toasts} removeToast={removeToast} />
                    </Router>
                </ErrorBoundary>
            </LanguageContext.Provider>
        </ThemeContext.Provider>
    );
}
