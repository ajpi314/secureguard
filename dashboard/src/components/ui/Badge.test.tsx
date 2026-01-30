
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Badge } from './Badge';

describe('Badge Component', () => {
    it('renders with correct label when provided', () => {
        render(<Badge severity="low" label="Safe" />);
        expect(screen.getByText('Safe')).toBeInTheDocument();
    });

    it('renders uppercase severity when label is missing', () => {
        render(<Badge severity="high" />);
        expect(screen.getByText('HIGH')).toBeInTheDocument();
    });

    it('applies red styling for high severity', () => {
        render(<Badge severity="high" label="Critical" />);
        const badge = screen.getByText('Critical');
        expect(badge.className).toContain('bg-red-100');
        expect(badge.className).toContain('text-red-700');
    });

    it('applies amber styling for medium/warning severity', () => {
        render(<Badge severity="warning" label="Warning" />);
        const badge = screen.getByText('Warning');
        expect(badge.className).toContain('bg-amber-100');
        expect(badge.className).toContain('text-amber-700');
    });

    it('applies slate styling for unknown severity', () => {
        render(<Badge severity="unknown-state" label="Unknown" />);
        const badge = screen.getByText('Unknown');
        expect(badge.className).toContain('bg-slate-100');
    });
});
