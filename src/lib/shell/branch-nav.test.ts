import { describe, expect, it } from 'vitest';
import { allBranchesHref, initials, scopeOf, switchHref, tabsFor } from './branch-nav';

describe('scopeOf', () => {
	it('is "all branches" outside a branch', () => {
		expect(scopeOf('/reports')).toEqual({ branchId: null, tab: null });
		expect(scopeOf('/shops')).toEqual({ branchId: null, tab: null });
		expect(scopeOf('/inventory/rice')).toEqual({ branchId: null, tab: null });
	});
	it('reads the branch and its section', () => {
		expect(scopeOf('/shops/b1/sales')).toEqual({ branchId: 'b1', tab: 'sales' });
		expect(scopeOf('/shops/b1')).toEqual({ branchId: 'b1', tab: '' });
		expect(scopeOf('/shops/b1/orders/ORD-1')).toEqual({ branchId: 'b1', tab: 'orders' });
		expect(scopeOf('/shops/b1/inventory')).toEqual({ branchId: 'b1', tab: 'stock' });
	});
});

describe('switching branch', () => {
	it('keeps the section and the period', () => {
		expect(switchHref('/shops/b1/sales', '?p=30d', 'b2')).toBe('/shops/b2/sales?p=30d');
	});
	it('drops the period where it means nothing, and falls back to overview', () => {
		expect(switchHref('/shops/b1/stock', '?p=30d', 'b2')).toBe('/shops/b2/stock');
		expect(switchHref('/reports', '', 'b2')).toBe('/shops/b2/overview');
		expect(switchHref('/shops/b1', '', 'b2')).toBe('/shops/b2/overview');
	});
	it('goes back to all branches with the period', () => {
		expect(allBranchesHref('?p=7d')).toBe('/reports?p=7d');
		expect(allBranchesHref('')).toBe('/reports');
	});
});

describe('tabs and initials', () => {
	it('hides money sections without money access', () => {
		expect(tabsFor(false).map((t) => t.slug)).not.toContain('expenses');
		expect(tabsFor(true).map((t) => t.slug)).toContain('money');
	});
	it('makes round-avatar initials', () => {
		expect(initials('Model Town (Main)')).toBe('MT');
		expect(initials('Airport Road')).toBe('AR');
		expect(initials('Gulberg')).toBe('G');
	});
});
