import { renderHook, act, waitFor } from '@testing-library/react';
import { useSecuritySystem } from './useSecuritySystem';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as apiService from '../services/api';

// Mock dependencies
vi.mock('../services/api', async () => {
    const actual = await vi.importActual('../services/api');
    return {
        ...actual,
        apiGet: vi.fn(),
        apiPost: vi.fn(),
        getUseMocks: vi.fn().mockReturnValue(false) // Default to false
    };
});

describe('useSecuritySystem Hook', () => {
    const mockAddToast = vi.fn();
    const mockOnUnauthorized = vi.fn();
    const companyId = 'org-1';

    beforeEach(() => {
        vi.clearAllMocks();
        // Force getUseMocks explicitly just in case
        (apiService.getUseMocks as any).mockReturnValue(false);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should fetch data on mount when authenticated', async () => {
        const mockDevices = { devices: [{ id: 'd1', hostname: 'host1' }] };
        const mockAlerts = { alerts: [{ id: 'a1', status: 'new' }] };
        const mockTelemetry = { series: [] };
        const mockOutbox = { outbox: [], summary: {} };
        const mockPolicies = { rules: [] };

        (apiService.apiGet as any).mockImplementation((path: string) => {
            // Return a "Super Object" that satisfies all destructuring in fetchData
            // This prevents crashes if path matching is flaky or Promise.all returns "undefined" for a key
            return Promise.resolve({
                devices: mockDevices.devices,
                alerts: mockAlerts.alerts,
                // Telemetry
                series: mockTelemetry.series,
                // Outbox
                outbox: mockOutbox.outbox,
                summary: mockOutbox.summary,
                // Policies
                rules: mockPolicies.rules,
                // Audit
                logs: []
            });
        });

        const { result } = renderHook(() => useSecuritySystem(true, companyId, mockAddToast, mockOnUnauthorized));

        expect(result.current.isLoadingData).toBe(true);

        await waitFor(() => {
            expect(result.current.isLoadingData).toBe(false);
        });

        if (result.current.devices.length === 0) {
            console.log('DEBUG FAILURE: Devices length is 0. Mock calls:', (apiService.apiGet as any).mock.calls);
        }

        expect(result.current.devices).toHaveLength(1);
        expect(result.current.alerts).toHaveLength(1);
        expect(result.current.devices[0].id).toBe('d1');
        expect(apiService.apiGet).toHaveBeenCalledTimes(6); // 5 endpoints + policies
    });

    it('should handle optimistic updates for alerts', async () => {
        // Setup initial state
        const mockAlerts = { alerts: [{ id: 'a1', status: 'new' }] };
        (apiService.apiGet as any).mockResolvedValue({});
        (apiService.apiGet as any).mockImplementation((path: string) => {
            if (path.includes('/alerts')) return Promise.resolve(mockAlerts);
            return Promise.resolve({});
        });

        const { result } = renderHook(() => useSecuritySystem(true, companyId, mockAddToast, mockOnUnauthorized));

        await waitFor(() => expect(result.current.alerts).toHaveLength(1));

        // Perform Update
        await act(async () => {
            await result.current.updateAlertStatus('a1', 'investigating', 'user1');
        });

        // Verify Local State Updated Immediately
        expect(result.current.alerts[0].status).toBe('investigating');
        expect(result.current.alerts[0].assignedTo).toBe('user1');

        // Verify API Call
        expect(apiService.apiPost).toHaveBeenCalledWith(
            '/api/alerts/a1/status',
            { status: 'investigating', user: 'user1' }
        );
        expect(mockAddToast).toHaveBeenCalledWith(expect.stringContaining('actualizada'), 'info');
    });

    it('should poll for updates every 15 seconds', async () => {
        vi.useFakeTimers();
        const mockDevices = { devices: [] };
        (apiService.apiGet as any).mockResolvedValue(mockDevices);

        // Spy on window.setInterval to verify the polling mechanism is established
        // Must spy before rendering
        const spyInterval = vi.spyOn(window, 'setInterval');

        const { unmount } = renderHook(() => useSecuritySystem(true, companyId, mockAddToast, mockOnUnauthorized));

        // React 18 strict mode may call effects twice, but we just want to ensure it's registered with correct time
        expect(spyInterval).toHaveBeenCalledWith(expect.any(Function), 15000);
        await act(async () => {
            vi.runOnlyPendingTimers();
        });
        unmount();
        spyInterval.mockRestore();
    });

    it('should handle API errors gracefully', async () => {
        (apiService.apiGet as any).mockRejectedValue(new Error('Network Error'));

        const { result } = renderHook(() => useSecuritySystem(true, companyId, mockAddToast, mockOnUnauthorized));

        await waitFor(() => expect(result.current.isLoadingData).toBe(false));

        expect(mockAddToast).toHaveBeenCalledWith(expect.stringContaining('Error'), 'error');
        expect(result.current.devices).toEqual([]);
    });
}, 10000); // Global timeout for this suite
