// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { safeNext } from './redirect';

describe('safeNext', () => {
	it.each([
		['/dashboard/abc', '/dashboard/abc'],
		['/create-storefront?x=1', '/create-storefront?x=1'],
		['/', '/']
	])('keeps %s', (input, expected) => {
		expect(safeNext(input)).toBe(expected);
	});

	it.each([null, undefined, '', 'dashboard', 'https://evil.example', '//evil.example', '/\\evil.example', '/a\nb', '/login', '/login?next=/x'])(
		'falls back for %j',
		(input) => {
			expect(safeNext(input)).toBe('/reports');
		}
	);

	it('accepts a custom fallback', () => {
		expect(safeNext('//x', '/shops')).toBe('/shops');
	});
});
