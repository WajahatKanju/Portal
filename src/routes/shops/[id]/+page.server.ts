import { error, fail } from '@sveltejs/kit';
import { getEdgeUrl } from '../../../lib/iam/runtime';
import { issueClaimCode } from '../../../lib/shop/claim';
import { loadShopList } from '../../../lib/shop/list';
import { checkMonitorAccess } from '../../../lib/shop/monitor-access'; // step4
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, request, params }) => {
	const cookie = request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	// step4: the live-data check runs beside the list; Sync + Platform decide ownership and MFA.
	const [list, monitor] = await Promise.all([
		loadShopList(locals.owner, cookie, edge),
		checkMonitorAccess(params.id, locals.owner, cookie, edge)
	]);
	const shop = list.shops.find((s) => s.id === params.id) ?? null;
	if (!shop && !list.failure) error(404, 'Shop not found');
	return { shop, failure: list.failure, monitor: shop ? monitor : ({ state: 'denied' } as const) };
};

export const actions: Actions = {
	claim: async ({ locals, request, params }) => {
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const result = await issueClaimCode(params.id, request.headers.get('cookie') ?? '', getEdgeUrl());
		if (!result.ok) return fail(result.status, { message: result.message });
		return { claim: { code: result.code, expiresAt: result.expiresAt } };
	}
};
