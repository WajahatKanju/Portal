import { describe, expect, it } from 'vitest';
import { COUNTRY_OPTIONS, nationalDigits, switchCountry } from './phone-format';

describe('COUNTRY_OPTIONS', () => {
	it('puts Pakistan first and the rest in alphabetical order', () => {
		expect(COUNTRY_OPTIONS[0].iso).toBe('PK');
		const rest = COUNTRY_OPTIONS.slice(1).map((c) => c.name);
		expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)));
	});
	it('has one entry per country', () => {
		const isos = COUNTRY_OPTIONS.map((c) => c.iso);
		expect(new Set(isos).size).toBe(isos.length);
	});
});

describe('nationalDigits', () => {
	it.each([
		['', ''],
		['0345 1234567', '3451234567'],
		['345 1234567', '3451234567'],
		['+92 345 1234567', '3451234567'],
		['+44 7911 123456', '7911123456'],
		['+999123', '']
	])('%j -> %j', (input, expected) => {
		expect(nationalDigits(input)).toBe(expected);
	});
});

describe('switchCountry', () => {
	it('starts a fresh number with just the code', () => {
		expect(switchCountry('', 'IN')).toBe('+91');
		expect(switchCountry('', 'US')).toBe('+1');
		expect(switchCountry('', 'PK')).toBe('+92');
	});
	it('keeps the digits already typed', () => {
		expect(switchCountry('0345 1234567', 'IN')).toBe('+91 34512 34567');
		expect(switchCountry('+44 7911 123456', 'PK')).toBe('+92 791 1123456');
	});
	it('ignores an unknown country', () => {
		expect(switchCountry('0345 1234567', 'ZZ')).toBe('0345 1234567');
	});
});
