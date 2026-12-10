import { describe, expect, it } from 'vitest';
import { maskPhone, normalizePhone } from './phone';

describe('normalizePhone', () => {
	it.each([
		['0300 1234567', '+923001234567'],
		['03001234567', '+923001234567'],
		['+92 300 1234567', '+923001234567'],
		['+92 (300) 123-4567', '+923001234567'],
		['923001234567', '+923001234567'],
		['3001234567', '+923001234567'],
		['0092 300 1234567', '+923001234567'],
		['+44 7911 123456', '+447911123456']
	])('accepts %s', (input, expected) => {
		expect(normalizePhone(input)).toBe(expected);
	});

	it.each(['', '   ', '+', 'abc', '0300123', '+92 21 1234567', '12345'])('rejects %j', (input) => {
		expect(normalizePhone(input)).toBeNull();
	});
});

describe('maskPhone', () => {
	it('masks a Pakistani mobile', () => {
		expect(maskPhone('+923001234567')).toBe('+92 300 ••• 4567');
	});
	it('masks other countries generically', () => {
		expect(maskPhone('+447911123456')).toBe('+44 ••• 3456');
	});
});
