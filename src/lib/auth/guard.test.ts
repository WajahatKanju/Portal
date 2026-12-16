import { describe, expect, it } from 'vitest';
import { guardRedirect, isPrivatePage, isProtectedPath } from './guard';

const owner = { phone: '+923001234567', name: null, tenantId: null };
const at = (pathname: string, search = '') => ({ pathname, search });

describe('isProtectedPath', () => {
	it.each(['/create-storefront', '/dashboard', '/dashboard/abc', '/shops', '/shops/1/link', '/dev/backend'])('protects %s', (p) => {
		expect(isProtectedPath(p)).toBe(true);
	});

	it.each(['/', '/login', '/v1/auth/session', '/dashboards', '/shopsy', '/robots.txt'])('leaves %s public', (p) => {
		expect(isProtectedPath(p)).toBe(false);
	});
});

describe('guardRedirect', () => {
	it('sends a signed-out visitor to login and remembers where they were going', () => {
		expect(guardRedirect(at('/dashboard'), null)).toBe('/login?next=%2Fdashboard');
		expect(guardRedirect(at('/dashboard/abc', '?tab=sales'), null)).toBe(
			`/login?next=${encodeURIComponent('/dashboard/abc?tab=sales')}`
		);
	});

	it('lets a signed-in owner through', () => {
		expect(guardRedirect(at('/dashboard'), owner)).toBeNull();
		expect(guardRedirect(at('/create-storefront'), owner)).toBeNull();
	});

	it('does not touch public pages for anyone', () => {
		for (const who of [null, owner]) {
			expect(guardRedirect(at('/'), who)).toBeNull();
			expect(guardRedirect(at('/v1/auth/send-code'), who)).toBeNull();
		}
		expect(guardRedirect(at('/login'), null)).toBeNull();
	});

	it.each(['/login', '/register', '/recover', '/recover/phone'])('bounces a signed-in owner away from %s', (p) => {
		expect(guardRedirect(at(p), owner)).toBe('/reports');
		expect(guardRedirect(at(p), null)).toBeNull();
	});

	it('never sends an owner back to a signed-out page', () => {
		expect(guardRedirect(at('/register', '?next=%2Fregister'), owner)).toBe('/reports');
		expect(guardRedirect(at('/login', '?next=%2Frecover'), owner)).toBe('/reports');
	});

	it('bounces a signed-in owner away from /login, honouring a safe next', () => {
		expect(guardRedirect(at('/login'), owner)).toBe('/reports');
		expect(guardRedirect(at('/login', '?next=%2Fcreate-storefront'), owner)).toBe('/create-storefront');
	});

	it('ignores an unsafe next', () => {
		expect(guardRedirect(at('/login', '?next=https%3A%2F%2Fevil.example'), owner)).toBe('/reports');
		expect(guardRedirect(at('/login', '?next=%2F%2Fevil.example'), owner)).toBe('/reports');
		expect(guardRedirect(at('/login', '?next=%2Flogin'), owner)).toBe('/reports');
	});
});

describe('isPrivatePage', () => {
	it('covers protected pages, the login page and the JSON API', () => {
		expect(isPrivatePage('/dashboard')).toBe(true);
		expect(isPrivatePage('/login')).toBe(true);
		expect(isPrivatePage('/api/shops/1/data')).toBe(true);
		expect(isPrivatePage('/')).toBe(false);
	});
});
