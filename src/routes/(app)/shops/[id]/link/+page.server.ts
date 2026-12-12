import { fail, error, redirect } from '@sveltejs/kit';
import { getEdgeUrl } from '../../../../../lib/iam/runtime';
import { issueClaimCode } from '../../../../../lib/shop/claim';
import { loadShopList } from '../../../../../lib/shop/list';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, request, params }) => {
	const cookie = request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const list = await loadShopList(locals.owner, cookie, edge);
	const shop = list.shops.find((s) => s.id === params.id) ?? null;
	if (!shop && !list.failure) error(404, 'Shop not found');
	return { shop, failure: list.failure };
};

export const actions: Actions = {
	link: async ({ locals, request, params }) => {
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const result = await issueClaimCode(params.id, request.headers.get('cookie') ?? '', getEdgeUrl());
		if (!result.ok) return fail(result.status, { message: result.message });
		return { claim: { code: result.code, expiresAt: result.expiresAt } };
	}
};
