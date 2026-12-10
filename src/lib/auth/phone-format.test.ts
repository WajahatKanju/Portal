import { describe, expect, it } from 'vitest';
import { caretForDigits, countDigits, detectCountry, flagOf, formatPhoneInput } from './phone-format';
import { normalizePhone } from './phone';

describe('formatPhoneInput', () => {
	it.each([
		// Pakistan, leading zero
		['', ''],
		['0', '0'],
		['0300', '0300'],
		['03001', '0300 1'],
		['03001234567', '0300 1234567'],
		['0300-123-4567', '0300 1234567'],
		['030012345678999', '0300 1234567'],
		// Pakistan, bare mobile
		['300', '300'],
		['3001234567', '300 1234567'],
		// Pakistan, international: "+92 345" then the rest
		['+92', '+92'],
		['+923', '+92 3'],
		['+92345', '+92 345'],
		['+923451234567', '+92 345 1234567'],
		['+92 (345) 123-4567', '+92 345 1234567'],
		['0092 345 1234567', '+92 345 1234567'],
		['923451234567', '+92 345 1234567'],
		['+9234512345678999', '+92 345 1234567'],
		// Other countries keep their own grouping
		['+447911123456', '+44 7911 123456'],
		['+14155552671', '+1 415 555 2671'],
		['+919876543210', '+91 98765 43210'],
		['+971501234567', '+971 50 123 4567'],
		['+966501234567', '+966 50 123 4567'],
		// Unknown or partial codes are left readable
		['+', '+'],
		['+9', '+9'],
		['+999123', '+999123'],
		['abc', ''],
		['12345', '12345']
	])('formats %j as %j', (input, expected) => {
		expect(formatPhoneInput(input)).toBe(expected);
	});

	it('is idempotent', () => {
		for (const s of ['0300 1234567', '+92 300 1234567', '+44 7911 123456', '300 1234567']) {
			expect(formatPhoneInput(s)).toBe(s);
		}
	});

	it('never changes whether a number is valid', () => {
		for (const s of ['0300 1234567', '+92 (300) 123-4567', '3001234567', '+44 7911 123456', '0300123', '+92 21 1234567']) {
			expect(normalizePhone(formatPhoneInput(s))).toBe(normalizePhone(s));
		}
	});
});

describe('detectCountry', () => {
	it.each([
		['0300 1234567', 'PK'],
		['300 1234567', 'PK'],
		['+92 300', 'PK'],
		['+44 7911', 'GB'],
		['+1 415', 'US'],
		['+971 50', 'AE'],
		['+91 98765', 'IN']
	])('reads %j as %s', (input, iso) => {
		expect(detectCountry(input)?.iso).toBe(iso);
	});

	it.each(['', '+', '+9', '+999', '12345'])('cannot tell for %j', (input) => {
		expect(detectCountry(input)).toBeNull();
	});
});

describe('caret helpers', () => {
	it('counts digits only', () => {
		expect(countDigits('+92 300 12')).toBe(7);
	});
	it('places the caret after the nth digit, skipping separators', () => {
		expect(caretForDigits('+92 300 1234567', 5)).toBe(7);
		expect(caretForDigits('0300 1234567', 4)).toBe(4);
		expect(caretForDigits('0300 1234567', 5)).toBe(6);
	});
	it('handles empty and overshoot', () => {
		expect(caretForDigits('+', 0)).toBe(1);
		expect(caretForDigits('', 0)).toBe(0);
		expect(caretForDigits('0300', 9)).toBe(4);
	});
});

describe('flagOf', () => {
	it('builds a regional-indicator flag', () => {
		expect(flagOf('PK')).toBe('\u{1F1F5}\u{1F1F0}');
	});
});
