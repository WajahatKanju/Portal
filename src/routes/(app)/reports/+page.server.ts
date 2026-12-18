import { getEdgeUrl } from '../../../lib/iam/runtime';
import { can } from '../../../lib/access';
import { redactForRole } from '../../../lib/reports/redact';
import { loadShopList } from '../../../lib/shop/list';
import { shopDataFor } from '../../../lib/shop/server-access';
import type { ShopData } from '../../../lib/shop/portal-data';
import type { PageServerLoad } from './$types';

const CONCURRENCY = 4;
const TIMEOUT_MS = 4_000;

/** Every shop's feed for the owner-wide report: a few at a time, one slow shop never blocks the rest. */
export const load: PageServerLoad = async ({ locals, request }) => {
	const list = await loadShopList(locals.owner, request.headers.get('cookie') ?? '', getEdgeUrl());
	const canMoney = can(locals.owner, 'money.view');
	const mfa = locals.owner?.assurance === 'mfa';
	const reports: { id: string; name: string; main: boolean; feed: ShopData | null }[] = [];
	if (!list.failure && mfa) {
		const queue = [...list.shops];
		const out = new Map<string, ShopData | null>();
		const worker = async () => {
			for (let shop = queue.shift(); shop; shop = queue.shift()) {
				try {
					const r = await shopDataFor({ locals, request }, shop.id, TIMEOUT_MS);
					out.set(shop.id, r.ok ? redactForRole(r.value.data, canMoney) : null);
				} catch {
					out.set(shop.id, null);
				}
			}
		};
		await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.shops.length) }, worker));
		for (const s of list.shops) reports.push({ id: s.id, name: s.name, main: s.main, feed: out.get(s.id) ?? null });
	}
	return {
		businessName: list.businessName,
		failure: list.failure,
		needsMfa: !mfa && !list.failure,
		canMoney,
		reports,
		generatedAt: new Date().toISOString()
	};
};
