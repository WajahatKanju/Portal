import { error, fail } from '@sveltejs/kit';
import { getEdgeUrl } from '../../../lib/iam/runtime';
import { loadShopList } from '../../../lib/shop/list';
import { createManagementClient } from '../../../lib/shop/management';
import { shopDataFor } from '../../../lib/shop/server-access';
import type { Actions, PageServerLoad } from './$types';

/**
 * A small server-rendered console over the same endpoints the future UI will
 * use. It exists so the mock data can be seen and changed from a browser while
 * the real screens are still being designed. Every read goes through the same
 * authorization and snapshot parser as a production page; the write actions
 * call the portal-shaped management routes and report honestly when a
 * deployment does not carry them.
 */

const field = (form: FormData, name: string): string => {
	const value = form.get(name);
	return typeof value === 'string' ? value.trim() : '';
};

const devOnly = () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
};

export const load: PageServerLoad = async (event) => {
	// Local-only. A production build answers 404, so the console cannot be used as a bypass.
	devOnly();

	const { locals, request, url } = event;
	const cookie = request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();

	const list = await loadShopList(locals.owner, cookie, edge);

	const requested = url.searchParams.get('shop');
	const shop = list.shops.find((candidate) => candidate.id === requested) ?? list.shops[0] ?? null;

	if (!shop) {
		return { businessName: list.businessName, shops: list.shops, shop: null, failure: list.failure, data: null, staff: null, staffFailure: null };
	}

	const [result, staffResult] = await Promise.all([
		shopDataFor(event, shop.id),
		createManagementClient({ baseUrl: edge, cookie }).listStaff(shop.id)
	]);

	return {
		businessName: list.businessName,
		shops: list.shops,
		shop,
		failure: list.failure,
		data: result.ok ? result.value.data : null,
		dataFailure: result.ok ? null : result.message,
		staff: staffResult.ok ? staffResult.value : null,
		staffFailure: staffResult.ok ? null : staffResult.message
	};
};

export const actions: Actions = {
	/** Record a sale through the mock's POS sender, exactly as a device would push it. */
	sale: async ({ request, locals }) => {
		devOnly();
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const form = await request.formData();
		const shopId = field(form, 'shopId');
		const sku = field(form, 'sku') || 'DEMO-1';
		const name = field(form, 'name') || 'Demo item';
		const quantity = Number(field(form, 'quantity') || '1');
		const unitMinor = Number(field(form, 'unit') || '500');
		if (!shopId) return fail(400, { message: 'Choose a shop first.' });
		if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 99) {
			return fail(400, { message: 'Quantity must be a whole number between 1 and 99.' });
		}
		if (!Number.isSafeInteger(unitMinor) || unitMinor < 0) {
			return fail(400, { message: 'Unit price must be a whole number of minor units.' });
		}

		const orderId = `DEMO-${Date.now().toString(36).toUpperCase()}`;
		const res = await fetch(`${getEdgeUrl().replace(/\/+$/, '')}/__mock/sale`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Cookie: request.headers.get('cookie') ?? ''
			},
			body: JSON.stringify({
				shop_id: shopId,
				order_id: orderId,
				currency: 'PKR',
				total_minor: String(quantity * unitMinor),
				customer: 'Walk-in',
				status: 'settled',
				payment_method: 'Cash',
				lines: [{ sku, name, quantity, unit_price_minor: String(unitMinor) }]
			})
		}).catch(() => null);

		if (!res) return fail(503, { message: 'The mock is not running. Start it with npm run dev:full.' });
		if (!res.ok) {
			return fail(res.status, {
				message:
					res.status === 404
						? 'The local sale control needs the mock IAM server (npm run dev:full).'
						: `The sender answered ${res.status}.`
			});
		}
		return { message: `Recorded ${orderId} for ${quantity} × ${name}.` };
	},

	stock: async ({ request, locals }) => {
		devOnly();
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const form = await request.formData();
		const shopId = field(form, 'shopId');
		const sku = field(form, 'sku');
		const mode = field(form, 'mode');
		const amount = Number(field(form, 'amount'));
		if (!shopId || !sku) return fail(400, { message: 'Choose a shop and a SKU.' });
		if (!Number.isSafeInteger(amount)) return fail(400, { message: 'Amount must be a whole number.' });

		const client = createManagementClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		});
		const result = await client.adjustStock(shopId, sku, mode === 'set' ? { set: amount } : { delta: amount });
		if (!result.ok) return fail(result.status, { message: result.message });
		return { message: `${sku}: available ${result.value.available}, on hand ${result.value.onHand}.` };
	},

	staff: async ({ request, locals }) => {
		devOnly();
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const form = await request.formData();
		const shopId = field(form, 'shopId');
		const staffId = field(form, 'staffId');
		const op = field(form, 'op');
		if (!shopId || !staffId) return fail(400, { message: 'Choose a shop and a staff member.' });

		const client = createManagementClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		});
		const result =
			op === 'reset-pin'
				? await client.resetPin(shopId, staffId)
				: await client.setStaffActive(shopId, staffId, op === 'activate');
		if (!result.ok) return fail(result.status, { message: result.message });
		return {
			message:
				op === 'reset-pin'
					? `${result.value.name} must choose a new PIN on the next sign-in.`
					: `${result.value.name} is now ${result.value.active ? 'active' : 'inactive'}.`
		};
	}
};
