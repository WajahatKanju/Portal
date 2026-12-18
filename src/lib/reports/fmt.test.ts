import { describe, expect, it } from 'vitest';
import { plural, pluralOf } from './fmt';

describe('plural', () => {
	it('counts and pluralises', () => {
		expect(plural(1, 'order')).toBe('1 order');
		expect(plural(4, 'branch')).toBe('4 branches');
		expect(plural(0, 'counter')).toBe('0 counters');
		expect(plural(2, 'category')).toBe('2 categories');
		expect(plural(1200, 'item')).toBe('1,200 items');
		expect(plural(3, 'synced order')).toBe('3 synced orders');
	});
	it('keeps vowel+y words regular and lets callers override', () => {
		expect(pluralOf('day')).toBe('days');
		expect(pluralOf('box')).toBe('boxes');
		expect(plural(2, 'person', 'people')).toBe('2 people');
	});
});
