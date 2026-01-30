import { jest } from '@jest/globals';

// Mocks
const mockDbRun = jest.fn();
const mockDbGet = jest.fn();
const mockDbAll = jest.fn();
const mockEvaluateRisk = jest.fn();
const mockNotifyAlert = jest.fn();
const mockGetCompanyPolicy = jest.fn();
const mockLogAuditEvent = jest.fn();

// Mock dependencies
await jest.unstable_mockModule('../config/db.js', () => ({
    dbRun: mockDbRun,
    dbGet: mockDbGet,
    dbAll: mockDbAll
}));

await jest.unstable_mockModule('../services/detectionService.js', () => ({
    evaluateRisk: mockEvaluateRisk
}));

await jest.unstable_mockModule('../services/alertService.js', () => ({
    notifyAlert: mockNotifyAlert
}));

await jest.unstable_mockModule('../services/policyService.js', () => ({
    getCompanyPolicy: mockGetCompanyPolicy
}));

await jest.unstable_mockModule('../services/auditService.js', () => ({
    logAuditEvent: mockLogAuditEvent
}));

await jest.unstable_mockModule('../utils/parsers.js', () => ({
    parseJson: (json, fallback) => {
        try {
            return JSON.parse(json);
        } catch {
            return fallback;
        }
    }
}));

await jest.unstable_mockModule('../config/constants.js', () => ({
    ALERT_DEDUP_ENABLED: true,
    ALERT_COOLDOWN_MINUTES: 60
}));

// Mock network utils to avoid actual processing
await jest.unstable_mockModule('../utils/network.js', () => ({
    getConnectionConfidence: () => 1.0,
    getDomainConfidence: () => 1.0,
    clampConfidence: (v) => v,
    CLOUD_DOMAINS: ['google.com'],
    isIpAddress: () => false,
    normalizeDestination: (d) => d,
    classifyDestination: () => 'unknown'
}));

// Import module under test
const { ingestTelemetry } = await import('../controllers/telemetryController.js');

describe('Telemetry Controller - Comprehensive Tests', () => {
    let req, res;

    beforeEach(() => {
        req = {
            body: {
                deviceId: 'dev-1',
                companyId: 'org-1',
                hostname: 'test-host',
                connections: [],
                bytesSentTotal: 1000,
                bytesRecvTotal: 1000
            }
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        jest.clearAllMocks();

        // Default Mocks
        mockGetCompanyPolicy.mockResolvedValue({
            alertScoreThreshold: 50,
            alertSeverityHighThreshold: 80
        });
        mockEvaluateRisk.mockResolvedValue({ score: 0, factors: [] });
        mockDbAll.mockResolvedValue([]); // No known destinations

        // Default dbGet behavior (return null unless specified)
        mockDbGet.mockResolvedValue(null);
    });

    it('should ingest valid payload and update device', async () => {
        await ingestTelemetry(req, res);

        expect(mockDbRun).toHaveBeenCalledWith(
            expect.stringContaining('INSERT OR IGNORE INTO devices'),
            expect.any(Array)
        );
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'ok', riskScore: 0 }));
    });

    it('should trigger alert when risk score exceeds threshold', async () => {
        mockEvaluateRisk.mockResolvedValue({
            score: 90,
            factors: [{ code: 'TOR_EXIT_NODE' }]
        });

        await ingestTelemetry(req, res);

        // Regex used to handle potential newlines in SQL
        expect(mockDbRun).toHaveBeenCalledWith(
            expect.stringMatching(/INSERT INTO alerts/),
            expect.any(Array)
        );
        expect(mockNotifyAlert).toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ alertId: expect.stringMatching(/^al-/) }));
    });

    it('should deduplicate alerts during cooldown', async () => {
        mockEvaluateRisk.mockResolvedValue({
            score: 90,
            factors: [{ code: 'TOR_EXIT_NODE' }]
        });

        // Mock specific dbGet call for "SELECT ... FROM alerts"
        mockDbGet.mockImplementation(async (sql) => {
            if (sql.includes('FROM alerts')) {
                return {
                    id: 'existing-alert',
                    details_json: JSON.stringify([{ code: 'TOR_EXIT_NODE' }])
                };
            }
            if (sql.includes('SELECT company_id FROM devices')) return null;
            return null;
        });

        await ingestTelemetry(req, res);

        expect(mockDbRun).toHaveBeenCalledWith(
            expect.stringMatching(/UPDATE alerts[\s\S]*SET/),
            expect.any(Array)
        );
        expect(mockNotifyAlert).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ alertId: 'existing-alert' }));
    });
});
