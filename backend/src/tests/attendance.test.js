
import { jest } from '@jest/globals';

// Define mocks function to run before imports
const mockDb = {
    dbAll: jest.fn(),
    dbGet: jest.fn(),
    dbRun: jest.fn()
};

const mockPolicyService = {
    getCompanyPolicy: jest.fn()
};

const mockBaselineService = {
    getDeviceBaseline: jest.fn(),
    getCompanyBaseline: jest.fn(),
    resolveTimeBuckets: jest.fn(),
    getBaselineBucketMetric: jest.fn()
};

const mockDestinationService = {
    loadCompanyDestinations: jest.fn()
};

// Mock the modules using unstable_mockModule (ESM support)
jest.unstable_mockModule('../config/db.js', () => mockDb);
jest.unstable_mockModule('../services/policyService.js', () => mockPolicyService);
jest.unstable_mockModule('../services/baselineService.js', () => mockBaselineService);
jest.unstable_mockModule('../services/destinationService.js', () => mockDestinationService);

// Dynamic import of the module under test AFTER mocking
const { evaluateRisk } = await import('../services/detectionService.js');

describe('Attendance Alerts Logic', () => {
    const mockCompanyId = 'test-org';
    const mockDeviceId = 'test-device';
    // Base payload
    const basePayload = {
        bytesSentTotal: 1000,
        connections: [],
        topProcesses: [],
        attendanceConfig: {
            shiftStart: '09:00',
            shiftEnd: '18:00',
            lunchStart: '13:00',
            lunchDuration: 60,
            toleranceMinutes: 15,
            lunchToleranceMinutes: 15
        }
    };

    // Helper to set "Now"
    const setNow = (hours, minutes) => {
        const date = new Date();
        date.setHours(hours, minutes, 0, 0);
        return date.getTime();
    };

    beforeAll(() => {
        jest.useFakeTimers();

        // Setup default mock returns
        mockDb.dbAll.mockResolvedValue([]);
        mockDb.dbGet.mockResolvedValue({});
        mockDb.dbRun.mockResolvedValue({});

        mockPolicyService.getCompanyPolicy.mockResolvedValue({
            alertScoreThreshold: 60,
            baselineMinSamples: 100
        });

        mockBaselineService.getDeviceBaseline.mockResolvedValue({});
        mockBaselineService.getCompanyBaseline.mockResolvedValue({});
        mockBaselineService.resolveTimeBuckets.mockReturnValue({ hour: 10, weekday: 1 });
        mockBaselineService.getBaselineBucketMetric.mockReturnValue(0);

        mockDestinationService.loadCompanyDestinations.mockResolvedValue(new Map());
    });

    afterAll(() => {
        jest.useRealTimers();
    });

    test('Should trigger Late Arrival if first seen > start + tolerance', async () => {
        // Mock "Now" to 09:30 (Late, since limit is 09:15)
        jest.setSystemTime(setNow(9, 30));

        const result = await evaluateRisk(
            mockDeviceId,
            basePayload,
            mockCompanyId,
            null // previousLastSeen = null (first seen)
        );

        const lateFactor = result.factors.find(f => f.code === 'late_arrival');
        expect(lateFactor).toBeDefined();
        expect(lateFactor.score).toBe(15);
        expect(lateFactor.message).toContain('Llegada tardía');
    });

    test('Should NOT trigger Late Arrival if seen within tolerance', async () => {
        // Mock "Now" to 09:10 (OK, limit is 09:15)
        jest.setSystemTime(setNow(9, 10));

        const result = await evaluateRisk(
            mockDeviceId,
            basePayload,
            mockCompanyId,
            null
        );

        const lateFactor = result.factors.find(f => f.code === 'late_arrival');
        expect(lateFactor).toBeUndefined();
    });

    test('Should NOT trigger Late Arrival if previously seen today', async () => {
        // Mock "Now" to 09:30
        const nowTs = setNow(9, 30);
        jest.setSystemTime(nowTs);

        // previousLastSeen was 09:00 (seen earlier today)
        const prevTs = setNow(9, 0);

        const result = await evaluateRisk(
            mockDeviceId,
            basePayload,
            mockCompanyId,
            prevTs
        );

        const lateFactor = result.factors.find(f => f.code === 'late_arrival');
        expect(lateFactor).toBeUndefined();
    });

    test('Should trigger Extended Lunch if gap > duration + tolerance', async () => {
        // Mock "Now" to 14:30
        jest.setSystemTime(setNow(14, 30));

        // Previously seen at 13:00. Gap = 90 mins.
        // Allowed = 60 + 15 = 75 mins.
        const prevTs = setNow(13, 0);

        const result = await evaluateRisk(
            mockDeviceId,
            basePayload,
            mockCompanyId,
            prevTs
        );

        const lunchFactor = result.factors.find(f => f.code === 'extended_lunch');
        expect(lunchFactor).toBeDefined();
        expect(lunchFactor.score).toBe(15);
        expect(lunchFactor.message).toContain('Almuerzo extendido');
    });

    test('Should NOT trigger Extended Lunch if gap is small', async () => {
        // Mock "Now" to 14:10
        jest.setSystemTime(setNow(14, 10));

        // Previously seen at 13:00. Gap = 70 mins.
        // Allowed = 60 + 15 = 75 mins.
        const prevTs = setNow(13, 0);

        const result = await evaluateRisk(
            mockDeviceId,
            basePayload,
            mockCompanyId,
            prevTs
        );

        const lunchFactor = result.factors.find(f => f.code === 'extended_lunch');
        expect(lunchFactor).toBeUndefined();
    });
});
