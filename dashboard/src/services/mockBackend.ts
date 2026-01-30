import { Device } from '../types';
import { getSlaMinutes } from '../utils/formatters';

export const MockBackendService = {

    delay: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),

    getInitialDevices: async (orgId: string): Promise<Device[]> => {

        await MockBackendService.delay(600);

        return [

            {

                id: 'dev-001', organizationId: orgId, hostname: 'PC-FINANZAS-01', user: 'c.rodriguez',

                userRole: 'Analista Contable', workHours: '09:00 - 18:00',

                ip: '192.168.1.45', location: 'Oficina Central', status: 'online', lastSeen: 'Hace 10s',

                riskScore: 35, riskFactors: ['+15 Puerto Poco Común (4444)', '+20 Llegada Tardía'], tags: [],

                os: 'Windows 11', agentVersion: '1.0.0',
                cpu: 15, ram: 45, disk: 60, networkUp: 1024, networkDown: 2048,
                bytesSentTotal: 45000000, bytesRecvTotal: 120000000,

                topProcesses: [

                    { pid: 1024, name: 'chrome.exe', bytesSent: 15000000, bytesRecv: 80000000, isSuspicious: false, category: 'Browser' },

                    { pid: 4501, name: 'excel.exe', bytesSent: 500000, bytesRecv: 10000, isSuspicious: false, category: 'Office' }

                ],

                connections: [

                    { remoteIp: '142.250.1.1', domain: 'google.com', port: 443, bytesSent: 5000, bytesRecv: 20000, isNew: false, timestamp: '10:00:01' }

                ],

                attendanceConfig: { shiftStart: '09:00', shiftEnd: '18:00', lunchStart: '13:00', lunchDuration: 60 },

                attendanceStatus: { actualArrival: '09:45', isLate: true, actualLunchDuration: 45, isLunchExtended: false },

                trustScore: 88, riskTrend: 'stable', department: 'Finanzas', encryptionStatus: true, firewallStatus: true, lastScan: '08:00 AM', currentWindow: 'Excel', idleTime: 1, productivityScore: 96, recentActivity: [], fileLogs: [], screenshots: [], playbooks: [], vulnerabilities: [], aiInsights: []

            },

            {

                id: 'dev-003', organizationId: orgId, hostname: 'LAPTOP-VENTAS-04', user: 'm.gonzalez',

                userRole: 'Gerente Zonal', workHours: '09:00 - 18:00',

                ip: '192.168.1.105', location: 'Remoto', status: 'warning', lastSeen: 'Hace 1m',

                riskScore: 70, riskFactors: ['+50 Subida > 200MB', '+20 Almuerzo Extendido'], tags: [],

                os: 'Windows 10', agentVersion: '1.0.0',
                cpu: 75, ram: 80, disk: 90, networkUp: 5000, networkDown: 1000,
                bytesSentTotal: 250000000, bytesRecvTotal: 50000000,

                topProcesses: [

                    { pid: 9999, name: 'powershell.exe', bytesSent: 210000000, bytesRecv: 5000, isSuspicious: true, category: 'System' },

                ],

                connections: [],

                attendanceConfig: { shiftStart: '09:00', shiftEnd: '18:00', lunchStart: '13:00', lunchDuration: 60 },

                attendanceStatus: { actualArrival: '08:55', isLate: false, actualLunchDuration: 110, isLunchExtended: true },

                trustScore: 35, riskTrend: 'up', department: 'Ventas', encryptionStatus: false, firewallStatus: true, lastScan: '3d ago', currentWindow: 'PowerShell', idleTime: 0, productivityScore: 20, recentActivity: [], fileLogs: [], screenshots: [], playbooks: [], vulnerabilities: [], aiInsights: []

            },

            ...Array.from({ length: 15 }).map((_, i) => ({

                id: `dev-node-${i}`, organizationId: orgId, hostname: `WS-${1000 + i}`, user: `user.${100 + i}`,

                userRole: 'Operador TI', workHours: 'Turno Rotativo',

                ip: `10.20.5.${i}`, location: 'VPN',

                status: Math.random() > 0.9 ? 'warning' : 'online', lastSeen: 'Live',

                riskScore: Math.floor(Math.random() * 20), riskFactors: [], tags: [],

                os: 'Windows 10', agentVersion: '1.0.0',
                cpu: Math.floor(Math.random() * 100), ram: Math.floor(Math.random() * 100), disk: Math.floor(Math.random() * 100), networkUp: 0, networkDown: 0,
                bytesSentTotal: Math.floor(Math.random() * 50000000), bytesRecvTotal: Math.floor(Math.random() * 100000000),

                topProcesses: [], connections: [],

                attendanceConfig: { shiftStart: '09:00', shiftEnd: '18:00', lunchStart: '13:00', lunchDuration: 60 },

                attendanceStatus: { actualArrival: '08:50', isLate: false, actualLunchDuration: 55, isLunchExtended: false },

                trustScore: 85, riskTrend: 'stable', department: 'IT', encryptionStatus: true, firewallStatus: true, lastScan: 'Auto', currentWindow: 'Outlook', idleTime: 0, productivityScore: 90, recentActivity: [], fileLogs: [], screenshots: [], playbooks: [], vulnerabilities: [], aiInsights: []

            } as Device))

        ];

    },

    getInitialAlerts: async (orgId: string) => {

        const suffix = orgId === 'org-2' ? '-B' : '';

        return [

            { id: `al-101${suffix}`, deviceId: 'dev-003', hostname: 'LAPTOP-VENTAS-04', type: 'High Volume Upload', severity: 'high', score: 70, timestamp: '09:55 AM', details: 'Puntaje > 60: Subida masiva detectada.', status: 'active', aiConfidence: 100, createdAt: new Date(Date.now() - 45 * 60000).toISOString(), slaMinutes: getSlaMinutes('high') },

            { id: `al-102${suffix}`, deviceId: 'dev-001', hostname: 'PC-FINANZAS-01', type: 'Late Arrival', severity: 'low', score: 20, timestamp: '09:45 AM', details: 'Usuario inició sesión 45 minutos tarde.', status: 'active', aiConfidence: 100, createdAt: new Date(Date.now() - 2 * 60 * 60000).toISOString(), slaMinutes: getSlaMinutes('low') },

            { id: `al-103${suffix}`, deviceId: 'dev-003', hostname: 'LAPTOP-VENTAS-04', type: 'Extended Lunch', severity: 'medium', score: 30, timestamp: '14:50 PM', details: 'Inactividad de mediodía excedió 90 minutos.', status: 'investigating', aiConfidence: 100, assignedTo: 'S. Molina', createdAt: new Date(Date.now() - 6 * 60 * 60000).toISOString(), slaMinutes: getSlaMinutes('medium') },

        ];

    },

    getPolicies: async (orgId: string) => {

        const basePolicies = [

            { id: 'p1', name: 'Umbral de Alerta (Score)', description: 'Generar alerta si el puntaje de riesgo supera 60.', enabled: true, category: 'DLP' },

            { id: 'p2', name: 'Monitoreo de Procesos', description: 'Detectar uso de powershell, curl, nmap, etc.', enabled: true, category: 'Device Control' },

            { id: 'p3', name: 'Control de Asistencia', description: 'Generar alertas por llegadas tardías (>15min) o almuerzos extendidos (>75min).', enabled: true, category: 'Productivity' }

        ];

        if (orgId === 'org-2') {

            return [

                { ...basePolicies[0], enabled: false },

                { ...basePolicies[1], enabled: true },

                { ...basePolicies[2], enabled: true },

                { id: 'p4', name: 'Control de USB', description: 'Detectar conexiones de almacenamiento externo.', enabled: true, category: 'Device Control' }

            ];

        }

        return basePolicies;

    }

    ,

    // Admin Methods
    getOrgs: async () => {
        await MockBackendService.delay(300);
        return [
            { id: 'org-1', name: 'Tech Solutions Inc', plan: 'ENTERPRISE' as const, deviceLimit: 100, alertEmail: 'alerts@techsolutions.com', alertRecipients: 'sec@techsolutions.com, it@techsolutions.com' },
            { id: 'org-2', name: 'StartUp Lab', plan: 'PRO' as const, deviceLimit: 20, alertEmail: 'alerts@startuplab.com', alertRecipients: '' }
        ];
    },

    getUsers: async (orgId: string) => {
        await MockBackendService.delay(400);
        return [
            { id: 'u1', name: 'Admin User', email: 'admin@techsolutions.com', role: 'ADMIN', organizationId: orgId, lastLogin: '2023-10-27T10:00:00Z', mfaEnabled: true },
            { id: 'u2', name: 'Carlos Rodriguez', email: 'c.rodriguez@techsolutions.com', role: 'USER', organizationId: orgId, lastLogin: '2023-10-27T09:00:00Z', mfaEnabled: false },
            { id: 'u3', name: 'Maria Gonzalez', email: 'm.gonzalez@techsolutions.com', role: 'USER', organizationId: orgId, lastLogin: '2023-10-26T18:00:00Z', mfaEnabled: true }
        ];
    },

    getDeletedUsers: async (orgId: string) => {
        await MockBackendService.delay(300);
        return [
            { id: 'du1', userId: 'u99', name: 'Ex Employee', email: 'ex@company.com', role: 'USER', deletedAt: Date.now() - 86400000, deletedBy: 'Admin User', companyId: orgId }
        ];
    },

    getPolicyConfig: async (orgId: string) => {
        await MockBackendService.delay(200);
        return {
            alertScoreThreshold: 60,
            uploadSpikeMb: 200,
            afterHoursMb: 50,
            baselineByHourEnabled: true
        };
    },

    getCompanySchedule: async (orgId: string) => {
        await MockBackendService.delay(200);
        return {
            timezone: 'America/New_York',
            toleranceMinutes: 15,
            lunchToleranceMinutes: 15,
            days: []
        };
    },

    getDestinations: async (orgId: string) => {
        await MockBackendService.delay(300);
        return [
            { destination: 'google.com', trustLevel: 'trusted', category: 'Search' },
            { destination: 'dropbox.com', trustLevel: 'monitor', category: 'Cloud Storage' }
        ];
    },

    login: async (email: string, pass: string) => {
        await MockBackendService.delay(500);
        // Fail if password does not match expected convention or specific 'wrong'
        if (pass === 'wrong' || (email.includes('admin') && pass !== 'admin123') || (email.includes('user') && pass !== 'user123')) {
            throw new Error('Invalid params');
        }

        const isUser = email.toLowerCase().includes('user') || email.includes('sarah');

        return {
            token: 'mock-jwt-token',
            user: {
                id: isUser ? 'u-mock-2' : 'u-mock-1',
                name: isUser ? 'Sarah User' : 'Super Admin Mock',
                email: email,
                role: isUser ? 'USER' : 'SUPERADMIN',
                organizationId: 'org-1', // Default
                lastLogin: new Date().toISOString()
            }
        };
    }
};
