import { telemetrySchema } from './telemetry.schema.js';

describe('Agent <-> Backend Contract', () => {
    const validPayload = {
        deviceId: 'agent-contract-001',
        companyId: 'org-default',
        hostname: 'CONTRACT-TEST-PC',
        os: 'Windows 11',
        cpu_usage: 45.5,
        metrics: {
            deltaSent: 1024,
            deltaRecv: 2048
        },
        connections: [
            { remoteIp: '8.8.8.8', port: 53, processName: 'dns.exe', confidence: 0.9 }
        ]
    };

    test('should accept a perfectly valid payload', () => {
        const { error } = telemetrySchema.validate(validPayload);
        expect(error).toBeUndefined();
    });

    test('should reject payload missing companyId', () => {
        const invalid = { ...validPayload };
        delete invalid.companyId;
        const { error } = telemetrySchema.validate(invalid);
        expect(error).toBeDefined();
        expect(error.details[0].message).toMatch(/"companyId" is required/);
    });

    test('should reject invalid data types (cpu_usage string)', () => {
        const invalid = { ...validPayload, cpu_usage: "high" };
        const { error } = telemetrySchema.validate(invalid);
        expect(error).toBeDefined();
        expect(error.details[0].message).toMatch(/"cpu_usage" must be a number/);
    });

    test('should allow optional fields to be missing', () => {
        const minimal = {
            deviceId: 'agent-min-001',
            companyId: 'org-default'
        };
        const { error } = telemetrySchema.validate(minimal);
        expect(error).toBeUndefined();
    });
});
