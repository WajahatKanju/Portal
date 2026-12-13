import { getEdgeUrl } from '../../../lib/iam/runtime';
import { loadShopList } from '../../../lib/shop/list';
import { loadShopStatuses } from '../../../lib/shop/status-list';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, request }) => {
	const list = await loadShopList(locals.owner, request.headers.get('cookie') ?? '', getEdgeUrl());
	// A failed directory read has nothing to decorate, and asking per shop would only fail too.
	const statuses = list.failure
		? { byShop: {}, note: null }
		: await loadShopStatuses({ locals, request }, list.shops);
	return { ...list, statuses: statuses.byShop, statusNote: statuses.note };
};
