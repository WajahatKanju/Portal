import { getEdgeUrl } from '../../../lib/iam/runtime';
import { loadShopList } from '../../../lib/shop/list';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, request }) =>
	loadShopList(locals.owner, request.headers.get('cookie') ?? '', getEdgeUrl());
