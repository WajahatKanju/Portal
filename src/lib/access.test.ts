import { describe, expect, it } from 'vitest';
import { can, permissionsOf, PERMISSIONS } from './access';
import { appNav } from './nav';
import { guardRequest } from './auth/hooks';
import { isProtectedPath } from './auth/guard';
import { loadCatalog } from './inventory/source';

const person = (extra: object = {}) => ({ tenantId: 't', assurance: 'mfa', ...extra });
const visit = (path: string, owner: ReturnType<typeof person> | null) =>
	guardRequest({ url: new URL(`http://portal.test${path}`), locals: { owner } });

describe('who can see what', () => {
	it('gives the owner everything and a visitor nothing', () => {
		expect(permissionsOf(person())).toEqual([...PERMISSIONS]);
		expect(permissionsOf(null)).toEqual([]);
	});

	it('refuses unknown roles and respects an explicit list', () => {
		expect(permissionsOf(person({ role: 'stranger' }))).toEqual([]);
		expect(permissionsOf(person({ permissions: [] }))).toEqual([]);
		expect(can(person({ permissions: ['products.view'] }), 'money.view')).toBe(false);
	});

	it('hides menu items and blocks the address as well', () => {
		const cashier = person({ role: 'cashier' });
		expect(appNav(permissionsOf(cashier)).map((l) => l.label)).toEqual(['Products', 'Account']);
		expect(visit('/inventory', cashier)).toBeNull();
		expect(visit('/messages', cashier)?.status).toBe(403);
		expect(visit('/shops/abc', cashier)?.status).toBe(403);
	});

	it('asks signed-out visitors to sign in on every signed-in page', () => {
		for (const path of ['/inventory', '/inventory/rice', '/messages', '/shops', '/account', '/dev']) {
			expect(isProtectedPath(path)).toBe(true);
		}
		expect(visit('/inventory', null)?.status).toBe(303);
		expect(isProtectedPath('/login')).toBe(false);
	});

	it('never sends cost to someone who may not see money', async () => {
		const { products } = await loadCatalog(person({ role: 'cashier' }));
		expect(products.length).toBeGreaterThan(0);
		expect(JSON.stringify(products)).not.toContain('costMinor');
		expect((await loadCatalog(null)).products).toEqual([]);
	});
});
