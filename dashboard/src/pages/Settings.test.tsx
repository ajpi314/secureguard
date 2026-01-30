import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { Settings } from './Settings';

// Mock child components to isolate Settings logic
vi.mock('../components/ui/Card', () => ({
    Card: ({ children, className }: any) => <div className={className} data-testid="card">{children}</div>
}));

vi.mock('../components/common/SchedulePlanner', () => ({
    SchedulePlanner: () => <div data-testid="schedule-planner">SchedulePlanner Mock</div>
}));

vi.mock('lucide-react', () => ({
    Building: () => <div data-testid="icon-building" />,
    MessageSquare: () => <div data-testid="icon-message" />
}));

vi.mock('../utils/exports', () => ({
    toCsvCell: (v: any) => v
}));

vi.mock('../utils/formatters', () => ({
    formatDateTime: (v: any) => '2023-01-01',
    formatBytes: (v: any) => '100 MB'
}));

describe('Settings Component - Dynamic Risk Config', () => {
    // Mock minimal required props
    const mockProps = {
        t: (key: string) => key,
        userRole: 'ADMIN',
        orgs: [{ id: 'org-1', name: 'Test Org', plan: 'ENTERPRISE' }],
        currentOrgId: 'org-1',
        onOrgChange: vi.fn(),
        addToast: vi.fn(),
        onUpdatePolicyConfig: vi.fn(),
        policyConfig: {
            alertScoreThreshold: 50,
            suspiciousProcesses: [],
            cloudDomains: []
        },
        // Other required props with no-op mocks
        policies: [],
        schedule: {
            days: [
                { id: 'mon', start: '09:00', end: '18:00', active: true },
                { id: 'tue', start: '09:00', end: '18:00', active: true }
            ]
        },
        auditEvents: [],
        consentLog: [],
        users: [],
        deletedUsers: [],
        devices: [],
        destinations: [],
        maskValue: (v: string) => v,
        onUpdateSchedule: vi.fn(),
        isTeamsConnected: false,
        toggleTeamsConnection: vi.fn(),
        onAuditExport: vi.fn(),
        onSaveCompany: vi.fn(),
        onCreateUser: vi.fn(),
        onDeleteUser: vi.fn(),
        onUpdateDestination: vi.fn(),
        onReloadDestinations: vi.fn(),
        onRotateCompanyKey: vi.fn(),
        language: 'es',
        alertRecipients: [],
        onAddAlertRecipients: vi.fn(),
        onRemoveAlertRecipient: vi.fn()
    };

    it('should render the component title', () => {
        render(<Settings {...mockProps} />);
        expect(screen.getByText(/Políticas por Empresa/i)).toBeInTheDocument();
    });

    it('should parse comma-separated suspicious processes into an array', async () => {
        render(<Settings {...mockProps} />);

        // Use findBy to wait for potential useEffect/rendering updates
        const input = await screen.findByPlaceholderText(/powershell.exe/i);

        fireEvent.change(input, { target: { value: 'notepad.exe, calc.exe,  cmd.exe ' } });

        // Select first save button (Policies section)
        const saveBtns = screen.getAllByText(/Guardar Cambios/i);
        fireEvent.click(saveBtns[0]);

        expect(mockProps.onUpdatePolicyConfig).toHaveBeenCalledWith(expect.objectContaining({
            suspiciousProcesses: ['notepad.exe', 'calc.exe', 'cmd.exe']
        }));
    });

    it('should parse comma-separated cloud domains into an array', async () => {
        render(<Settings {...mockProps} />);

        const input = await screen.findByPlaceholderText(/google, dropbox/i);

        fireEvent.change(input, { target: { value: 'mega.nz, personal-cloud.com' } });

        const saveBtns = screen.getAllByText(/Guardar Cambios/i);
        fireEvent.click(saveBtns[0]);

        expect(mockProps.onUpdatePolicyConfig).toHaveBeenCalledWith(expect.objectContaining({
            cloudDomains: ['mega.nz', 'personal-cloud.com']
        }));
    });

    it('should handle empty input correctly', async () => {
        render(<Settings {...mockProps} />);

        const input = await screen.findByPlaceholderText(/powershell.exe/i);
        fireEvent.change(input, { target: { value: '' } });

        const saveBtns = screen.getAllByText(/Guardar Cambios/i);
        fireEvent.click(saveBtns[0]);

        expect(mockProps.onUpdatePolicyConfig).toHaveBeenCalledWith(expect.objectContaining({
            suspiciousProcesses: []
        }));
    });
});
