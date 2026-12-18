import { fail, error } from '@sveltejs/kit';
import { getEdgeUrl } from '../../../../../lib/iam/runtime';
import { issueControl, loadControl, parseIssue } from '../../../../../lib/shop/control';
import { loadShopList } from '../../../../../lib/shop/list';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, request, params }) => {
	const cookie = request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const list = await loadShopList(locals.owner, cookie, edge);
	const shop = list.shops.find((s) => s.id === params.id) ?? null;
	if (!shop && !list.failure) error(404, 'Shop not found');
	const control = shop
		? await loadControl(params.id, cookie, edge)
		: { commands: [], tills: [], journal: [], failure: null };
	const { failure: controlFailure, ...lists } = control;
	return { shop, failure: list.failure ?? controlFailure, ...lists, formKey: crypto.randomUUID() };
};

export const actions: Actions = {
	issue: async ({ locals, request, params }) => {
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const parsed = parseIssue(await request.formData());
		if (!parsed.ok) return fail(parsed.status, { message: parsed.message });
		const sent = await issueControl(
			params.id,
			locals.owner.tenantId,
			parsed.value,
			request.headers.get('cookie') ?? '',
			getEdgeUrl()
		);
		if (!sent.ok) return fail(sent.status, { message: sent.message });
		const problems = Object.keys(sent.value.failed).length;
		return { issued: { count: sent.value.commands.length, seq: sent.value.commands[0]?.seq ?? 0, problems } };
	}
};
