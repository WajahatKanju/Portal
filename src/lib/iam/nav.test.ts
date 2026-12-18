import { describe, expect, it, vi } from 'vitest';
import { navOwner } from './nav';

const owner = { tenantId: 't-1', assurance: 'mfa' };
const asFetch = (fn: unknown) => fn as typeof fetch;

describe('navOwner', () => {
	it('is null when nobody is signed in, without calling Platform', async () => {
		const fetchFn = vi.fn();
		expect(await navOwner(null, '', 'http://edge', asFetch(fetchFn))).toBeNull();
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it('shows the business name', async () => {
		const fetchFn = vi.fn(async () => new Response(JSON.stringify({ tenant_id: 't-1', display_name: ' Mock Store ' }), { status: 200 }));
		expect(await navOwner(owner, 'c=1', 'http://edge', asFetch(fetchFn))).toEqual({ name: 'Mock Store', branches: [] });
	});

	it('lists the branches, main first, then by name', async () => {
		const shops = [
			{ id: 'b', name: 'Zed Road', status: 'active', main: false },
			{ id: 'c', name: 'Airport', status: 'active', main: false },
			{ id: 'a', name: 'Model Town', status: 'active', main: true }
		];
		const fetchFn = vi.fn(async () => new Response(JSON.stringify({ tenant_id: 't-1', display_name: 'Chain', shops }), { status: 200 }));
		const out = await navOwner(owner, 'c=1', 'http://edge', asFetch(fetchFn));
		expect(out?.branches.map((b) => b.name)).toEqual(['Model Town', 'Airport', 'Zed Road']);
	});

	it('stays signed in with no name when Platform is down', async () => {
		const fetchFn = vi.fn(async () => new Response('', { status: 503 }));
		expect(await navOwner(owner, 'c=1', 'http://edge', asFetch(fetchFn))).toEqual({ name: null, branches: [] });
	});
});
