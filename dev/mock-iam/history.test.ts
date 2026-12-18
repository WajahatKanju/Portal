import { describe, expect, it } from 'vitest';
import { parseSnapshot } from '../../src/lib/shop/monitor';
import { createMockEdge, OWNERS } from './handler';
import { buildHistory } from './history';

const NOW = Date.parse('2026-12-16T12:00:00Z');

describe('mock history', () => {
	it('is the same for the same shop and different for another', () => {
		const a = buildHistory('shop-a', NOW);
		expect(buildHistory('shop-a', NOW).orders.map((o) => o.total_minor)).toEqual(a.orders.map((o) => o.total_minor));
		expect(buildHistory('shop-b', NOW).orders.length).not.toBe(a.orders.length);
	});
	it('only holds past, well-formed data and balanced order totals', () => {
		const h = buildHistory('shop-a', NOW);
		expect(h.orders.length).toBeGreaterThan(100);
		for (const o of h.orders) {
			expect(Date.parse(o.occurred_at)).toBeLessThan(NOW);
			const sum = o.lines.reduce((s, l) => s + l.quantity * Number(l.unit_price_minor), 0);
			expect(String(sum)).toBe(o.total_minor);
		}
		expect(h.expenses.every((e) => Date.parse(e.paid_at) <= NOW)).toBe(true);
	});
	it('is off by default and, when on, reaches the portal parser intact', () => {
		const shop = `${OWNERS[1].tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;
		const plain = createMockEdge({ now: () => NOW });
		expect(parseSnapshot(plain.snapshotFor(shop).body)?.expenses).toEqual([]);

		const rich = createMockEdge({ now: () => NOW, history: true });
		const snap = parseSnapshot(rich.snapshotFor(shop).body)!;
		expect(snap.recentSales.length).toBeGreaterThan(100);
		expect(snap.expenses.length).toBeGreaterThan(5);
		expect(snap.treasury?.accounts.length).toBe(3);
		expect(snap.catalog.some((c) => c.variant === 'M' && c.product === 'Cotton T-Shirt')).toBe(true);
		expect(snap.recentSales.some((s) => s.lines?.some((l) => l.variant))).toBe(true);
	});
});

describe('chain catalog feed', () => {
	it('every branch lists products with stock that the Products page can read', async () => {
		const { readFeed } = await import('../../src/lib/inventory/feed');
		const edge = createMockEdge({ now: () => NOW, history: true });
		const owner = OWNERS[1];
		const res = (shop: string) => {
			const signed = edge.handle({ method: 'POST', path: '/v1/sign-in', contentType: 'application/json', body: JSON.stringify({ tenant_id: owner.tenantId, phone: owner.phone, password: 'correct-horse', totp_code: '123456' }) });
			const cookie = (signed.headers?.['Set-Cookie'] ?? '').split(';')[0];
			return edge.handle({ method: 'GET', path: `/v1/shops/${shop}/catalog`, cookie });
		};
		for (const digit of ['1', '2', '3', '4']) {
			const shop = `${owner.tenantId.slice(0, 2)}000000-0000-4000-8000-00000000000${digit}`;
			const feed = readFeed(shop, res(shop).json);
			expect(feed.items.length, `branch ${digit}`).toBeGreaterThan(20);
			expect(feed.items.some((i) => i.available > 0)).toBe(true);
		}
	});
});
