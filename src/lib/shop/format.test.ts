import { describe, expect, it } from 'vitest';
import { currencyExponent, formatMoney, lineTotalMinor } from './format';

describe('currencyExponent', () => {
	it('follows ISO 4217, not how a locale displays the currency', () => {
		expect(currencyExponent('PKR')).toBe(2);
		expect(currencyExponent('pkr')).toBe(2);
		expect(currencyExponent('USD')).toBe(2);
		expect(currencyExponent('JPY')).toBe(0);
		expect(currencyExponent('KWD')).toBe(3);
		expect(currencyExponent('CLF')).toBe(4);
	});

	it('defaults to 2 for codes it does not know', () => {
		expect(currencyExponent('XYZ')).toBe(2);
	});
});

describe('formatMoney', () => {
	it('formats minor units with grouping', () => {
		expect(formatMoney('245000', 'PKR')).toBe('PKR 2,450.00');
		expect(formatMoney('0', 'PKR')).toBe('PKR 0.00');
		expect(formatMoney('5', 'PKR')).toBe('PKR 0.05');
	});

	it('handles negatives (corrections)', () => {
		expect(formatMoney('-1050', 'PKR')).toBe('-PKR 10.50');
	});

	it('respects the currency exponent', () => {
		expect(formatMoney('500', 'JPY')).toBe('JPY 500');
		expect(formatMoney('1234', 'KWD')).toBe('KWD 1.234');
	});

	it('never loses precision on long values', () => {
		expect(formatMoney('12345678901234567890', 'PKR')).toBe('PKR 123,456,789,012,345,678.90');
	});

	it('shows an unparseable amount as is instead of guessing', () => {
		expect(formatMoney('abc', 'PKR')).toBe('PKR abc');
	});
});

describe('lineTotalMinor', () => {
	it('multiplies exactly', () => {
		expect(lineTotalMinor('50000', 2)).toBe('100000');
		expect(lineTotalMinor('-500', 3)).toBe('-1500');
	});

	it('refuses bad input', () => {
		expect(lineTotalMinor('x', 2)).toBe('0');
		expect(lineTotalMinor('500', 1.5)).toBe('0');
	});
});
