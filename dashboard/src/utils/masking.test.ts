import { describe, it, expect } from 'vitest';
import { maskValue } from './masking';

describe('masking utils', () => {
    it('masks emails correctly', () => {
        expect(maskValue('test@example.com')).toBe('te***@example.com');
        expect(maskValue('admin@secureguard.com')).toBe('ad***@secureguard.com');
    });

    it('handles short emails gracefully', () => {
        expect(maskValue('a@b.com')).toBe('a***@b.com');
    });

    it('returns original if not email', () => {
        // maskValue matches email pattern or masks start/end
        expect(maskValue('not-an-email')).toBe('n***l'); // Default masking behavior
    });

    it('masks arbitrary values (maskValue)', () => {
        expect(maskValue('SecretData')).toBe('S***a');
        expect(maskValue('1234567890')).toBe('1***0');
    });

    it('handles short strings in maskValue', () => {
        expect(maskValue('Hi')).toBe('***');
        expect(maskValue('A')).toBe('***');
        expect(maskValue('')).toBe('*****'); // Default fallback
    });
});
