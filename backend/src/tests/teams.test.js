import { jest } from '@jest/globals';

// Mocks
const mockDbGet = jest.fn();
const mockFetch = jest.fn();

// Mock dependencies BEFORE import
await jest.unstable_mockModule('../config/db.js', () => ({
    dbGet: mockDbGet,
    dbRun: jest.fn(),
    dbAll: jest.fn()
}));

// Mock global fetch
global.fetch = mockFetch;

// Import module under test
// We need to set env vars before import if they are used at top level (constants.js might use them)
process.env.ALERT_WEBHOOK_URL = 'http://webhook.test/teams';
process.env.ALERT_WEBHOOK_TYPE = 'teams';

// Note: alertService imports constants.js. 
// If constants read env vars at granular level, we are good.
// If not, we might need to mock constants.js
await jest.unstable_mockModule('../config/constants.js', () => ({
    ALERT_OUTBOX_BATCH_SIZE: 10,
    ALERT_OUTBOX_POLL_SECONDS: 0, // Disable polling
    ALERT_OUTBOX_RETRY_BASE_SECONDS: 1,
    ALERT_OUTBOX_RETRY_MAX_SECONDS: 1,
    ALERT_OUTBOX_MAX_ATTEMPTS: 3
}));

// Force re-import to pick up env vars if needed
const { processOutboxRow } = await import('../services/alertService.js');

describe('Teams Integration (Adaptive Cards)', () => {

    beforeEach(() => {
        jest.clearAllMocks();
        mockFetch.mockResolvedValue({ ok: true, status: 200 });
        mockDbGet.mockResolvedValue({ name: 'Acme Corp' }); // Mock company lookup
    });

    it('should generate a valid Adaptive Card payload for High Severity alert', async () => {
        const row = {
            id: 'ox-1',
            channel: 'webhook',
            company_id: 'org-1',
            status: 'processing',
            payload_json: JSON.stringify({
                id: 'al-1',
                type: 'network_anomaly',
                severity: 'high',
                score: 95,
                hostname: 'production-db',
                deviceId: 'dev-1',
                details: []
            })
        };

        await processOutboxRow(row);

        expect(mockFetch).toHaveBeenCalledTimes(1);
        const [url, options] = mockFetch.mock.calls[0];

        expect(url).toBe('http://webhook.test/teams');
        expect(options.method).toBe('POST');

        const body = JSON.parse(options.body);

        // Assert Teams Adaptive Card Structure
        expect(body).toHaveProperty('type', 'message');
        expect(body.attachments).toHaveLength(1);
        expect(body.attachments[0].contentType).toBe('application/vnd.microsoft.card.adaptive');

        const content = body.attachments[0].content;
        expect(content.type).toBe('AdaptiveCard');

        // Check Header (Red Color for High Severity)
        const header = content.body[0].items[0];
        expect(header.text).toContain('NETWORK_ANOMALY');
        expect(header.color).toBe('Attention'); // Red for high

        // Check Facts
        const facts = content.body[1].items[0].facts;
        expect(facts).toEqual(expect.arrayContaining([
            { title: 'Device:', value: 'production-db' },
            { title: 'Company:', value: 'Acme Corp' },
            { title: 'Risk Score:', value: '95' }
        ]));

        // Check Action Link
        expect(content.actions[0].type).toBe('Action.OpenUrl');
        expect(content.actions[0].url).toContain('/alerts/al-1');
    });

    it('should use Warning color for Medium severity', async () => {
        const row = {
            id: 'ox-2',
            channel: 'webhook',
            company_id: 'org-1',
            status: 'processing',
            payload_json: JSON.stringify({
                id: 'al-2',
                type: 'policy_violation',
                severity: 'medium',
                score: 50,
                deviceId: 'dev-2'
            })
        };

        await processOutboxRow(row);

        const body = JSON.parse(mockFetch.mock.calls[0][1].body);
        const header = body.attachments[0].content.body[0].items[0];
        expect(header.color).toBe('Warning'); // Yellow for medium
    });
});
