import { describe, expect, it } from 'vitest';
import { isPlausibleClaimCode, linkErrorMessage, normalizeClaimCode } from './link';

describe('normalizeClaimCode', () => {
	it('uppercases and trims', () => {
		expect(normalizeClaimCode('  abc-123-xyz ')).toBe('ABC-123-XYZ');
	});
	it('formats 9 bare characters as AAA-BBB-CCC', () => {
		expect(normalizeClaimCode('abc123xyz')).toBe('ABC-123-XYZ');
		expect(normalizeClaimCode('abc 123 xyz')).toBe('ABC-123-XYZ');
	});
	it('collapses repeated and edge dashes', () => {
		expect(normalizeClaimCode('--ABC--123--')).toBe('ABC-123');
	});
	it('strips unexpected characters', () => {
		expect(normalizeClaimCode('AB!C-12#3')).toBe('ABC-123');
	});
});

describe('isPlausibleClaimCode', () => {
	it('accepts a normal code', () => {
		expect(isPlausibleClaimCode('ABC-123-XYZ')).toBe(true);
	});
	it('rejects empty and too-short input', () => {
		expect(isPlausibleClaimCode('')).toBe(false);
		expect(isPlausibleClaimCode('AB-1')).toBe(false);
	});
	it('rejects overlong input', () => {
		expect(isPlausibleClaimCode('A'.repeat(65))).toBe(false);
	});
});

describe('linkErrorMessage', () => {
	it('does not reveal whether a code exists (400/401/403/404 look the same)', () => {
		const m = linkErrorMessage(404);
		expect(linkErrorMessage(400)).toBe(m);
		expect(linkErrorMessage(401)).toBe(m);
		expect(linkErrorMessage(403)).toBe(m);
	});
	it('maps expiry, rate limit, network and server errors', () => {
		expect(linkErrorMessage(410)).toMatch(/expired|already used/);
		expect(linkErrorMessage(429)).toMatch(/Too many/);
		expect(linkErrorMessage(0)).toMatch(/Can't reach/);
		expect(linkErrorMessage(503)).toMatch(/problem/);
	});
});
