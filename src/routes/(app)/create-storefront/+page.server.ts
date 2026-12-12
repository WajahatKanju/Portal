import { fail, redirect } from '@sveltejs/kit';
import { getEdgeUrl } from '../../../lib/iam/runtime';
import { createShopViaPlatform, isIdempotencyKey, newIdempotencyKey } from '../../../lib/shop/create';
import { validateDraft, type ShopDraft } from '../../../lib/shop/domain';
import type { Actions, PageServerLoad } from './$types';

/** One key per page view: a double-click or a retry after a timeout reuses it; a fresh page gets a fresh one. */
export const load: PageServerLoad = async ({ locals }) => ({
	idempotencyKey: newIdempotencyKey(),
	// Creating a shop is an owner action Platform only allows with MFA.
	mfa: locals?.owner?.assurance === 'mfa'
});

const field = (form: FormData, name: string): string => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		if (!locals.owner) {
			return fail(401, { message: 'Your session ended. Sign in again.', errors: {}, values: null });
		}

		const form = await request.formData();
		const domainType = field(form, 'domainType');
		const values: ShopDraft = {
			name: field(form, 'name'),
			domainType: domainType === 'custom' ? 'custom' : 'subdomain',
			customDomain: field(form, 'customDomain')
		};

		if (domainType !== 'subdomain' && domainType !== 'custom') {
			return fail(400, { message: 'Choose a subdomain or a custom domain.', errors: {}, values });
		}
		const errors = validateDraft(values);
		if (Object.keys(errors).length > 0) {
			return fail(400, { message: 'Check the highlighted fields.', errors, values });
		}
		const key = field(form, 'idempotencyKey');
		if (!isIdempotencyKey(key)) {
			return fail(400, { message: 'This page expired. Reload it and try again.', errors: {}, values });
		}

		const result = await createShopViaPlatform(
			values,
			locals.owner.tenantId,
			key,
			request.headers.get('cookie') ?? '',
			getEdgeUrl()
		);
		if (!result.ok) return fail(result.status, { message: result.message, errors: {}, values });

		redirect(303, `/shops/${encodeURIComponent(result.shop.shopId)}`);
	}
};
