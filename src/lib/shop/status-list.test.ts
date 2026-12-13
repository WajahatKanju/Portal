import { beforeEach, describe, expect, it, vi } from 'vitest';

const shopDataFor = vi.hoisted(() => vi.fn());
vi.mock('./server-access', () => ({ shopDataFor }));

import { loadShopStatuses } from './status-list';

const owner = { tenantId: 't', assurance: 'mfa' } as App.Locals['owner'];
const event = { locals: { owner }, request: new Request('http://portal.test/shops') };
const shops = [
	{ id: 'a', name: 'A', status: 'active', main: true },
	{ id: 'b', name: 'B', status: 'active', main: false }
];

const live = (lastSeenAt: string | null) => ({
	ok: true as const,
	value: {
		data: {
			lastSeenAt,
			asOf: lastSeenAt ? '2026-12-12T10:00:00Z' : null,
			status: lastSeenAt ? 'live' : 'last-synced'
		}
	}
});

describe('loadShopStatuses', () => {
	beforeEach(() => shopDataFor.mockReset());

	it('maps freshness for each shop independently', async () => {
		shopDataFor.mockImplementation(async (_event: unknown, id: string) =>
			live(id === 'a' ? '2026-12-12T09:59:00Z' : null)
		);
		const result = await loadShopStatuses(event, shops);

		expect(result.note).toBeNull();
		expect(result.byShop.a).toMatchObject({ lastSeenAt: '2026-12-12T09:59:00Z', feedStatus: 'live', unavailable: false });
		expect(result.byShop.b).toMatchObject({ lastSeenAt: null, feedStatus: 'last-synced', unavailable: false });
	});

	it('marks a refused read unavailable without failing the directory', async () => {
		shopDataFor.mockResolvedValue({ ok: false, status: 503, code: 'unavailable', message: 'down' });
		const result = await loadShopStatuses(event, shops);

		expect(result.byShop.a).toMatchObject({ unavailable: true });
		expect(result.byShop.b).toMatchObject({ unavailable: true });
	});

	it('contains a thrown read so the other shops still report', async () => {
		shopDataFor.mockImplementation(async (_event: unknown, id: string) => {
			if (id === 'a') throw new Error('boom');
			return live('2026-12-12T09:59:00Z');
		});
		const result = await loadShopStatuses(event, shops);

		expect(result.byShop.a).toMatchObject({ unavailable: true });
		expect(result.byShop.b).toMatchObject({ unavailable: false, feedStatus: 'live' });
	});

	it('does not ask Sync without an MFA session', async () => {
		const passwordOnly = {
			...event,
			locals: { owner: { ...owner, assurance: 'password' } as App.Locals['owner'] }
		};
		const result = await loadShopStatuses(passwordOnly, shops);

		expect(shopDataFor).not.toHaveBeenCalled();
		expect(result.note).toMatch(/authenticator/i);
	});

	it('asks for at most the configured number at once', async () => {
		let inFlight = 0;
		let peak = 0;
		shopDataFor.mockImplementation(async () => {
			inFlight += 1;
			peak = Math.max(peak, inFlight);
			await new Promise((done) => setTimeout(done, 5));
			inFlight -= 1;
			return live('2026-12-12T09:59:00Z');
		});

		await loadShopStatuses(event, shops, { concurrency: 1 });
		expect(peak).toBe(1);
	});
});
