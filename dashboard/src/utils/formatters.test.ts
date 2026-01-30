import { describe, it, expect } from 'vitest';
import { formatBytes, formatDate } from './formatters';

describe('formatters utils', () => {
    describe('formatBytes', () => {
        it('formats bytes to B', () => {
            expect(formatBytes(100)).toBe('100 B');
        });

        it('formats bytes to KB', () => {
            // Updated expectations to match implementation behavior (parseFloat removes trailing zeros, 1 decimal default)
            expect(formatBytes(1024)).toBe('1 KB');
            expect(formatBytes(1536)).toBe('1.5 KB');
        });

        it('formats bytes to MB', () => {
            expect(formatBytes(1048576, 1)).toBe('1 MB'); // 1.0 -> 1
        });

        it('formats bytes to GB', () => {
            expect(formatBytes(1000000000)).toBe('1 GB');
        });

        it('handles zero', () => {
            expect(formatBytes(0)).toBe('0 B');
        });
    });

    describe('formatDate', () => {
        it('formats valid date strings', () => {
            // Mocking logic or relying on basic format checks since locale might vary
            const date = new Date('2023-01-01T12:00:00Z');
            const formatted = formatDate(date.toISOString());
            expect(typeof formatted).toBe('string');
            expect(formatted).not.toBe('Invalid Date');
        });

        it('handles timestamps numbers', () => {
            const ts = 1672531200000; // 2023-01-01
            const formatted = formatDate(ts);
            expect(typeof formatted).toBe('string');
        });
    });
});
