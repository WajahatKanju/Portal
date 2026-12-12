import { error, fail } from '@sveltejs/kit';
import { getEdgeUrl } from '../../../../lib/iam/runtime';
import { issueClaimCode } from '../../../../lib/shop/claim';
import { isIdempotencyKey, newIdempotencyKey } from '../../../../lib/shop/create';
import { listInstallations, revokeInstallation } from '../../../../lib/shop/installations';
import { loadShopList } from '../../../../lib/shop/list';
import { checkMonitorAccess } from '../../../../lib/shop/monitor-access'; // step4
import type { Actions, PageServerLoad } from './$types';

const field = (form: FormData, name: string): string => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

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

	// Linked POS hosts need an owner session with MFA. Asking without one would just
	// return 403, so the page shows the gate instead of an error.
	let installations: { id: string; status: string; key: string }[] = [];
	let installationsFailure: string | null = null;
	if (shop && locals.owner?.assurance === 'mfa') {
		const result = await listInstallations(params.id, cookie, edge);
		// One idempotency key per row, so a double click cannot request the same revocation twice.
		if (result.ok) installations = result.value.map((row) => ({ ...row, key: newIdempotencyKey() }));
		else installationsFailure = result.message;
	}

	return {
		shop,
		failure: list.failure,
		monitor: shop ? monitor : ({ state: 'denied' } as const),
		installations,
		installationsFailure,
		installationsAvailable: Boolean(shop && locals.owner?.assurance === 'mfa')
	};
};

export const actions: Actions = {
	claim: async ({ locals, request, params }) => {
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const result = await issueClaimCode(params.id, request.headers.get('cookie') ?? '', getEdgeUrl());
		if (!result.ok) return fail(result.status, { message: result.message });
		return { claim: { code: result.code, expiresAt: result.expiresAt } };
	},

	revoke: async ({ locals, request, params }) => {
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const form = await request.formData();
		const installationId = field(form, 'installationId').trim();
		const key = field(form, 'idempotencyKey');
		if (!installationId) return fail(400, { message: 'Choose a host to revoke.' });
		if (!isIdempotencyKey(key)) return fail(400, { message: 'This page expired. Reload it and try again.' });

		const result = await revokeInstallation(
			installationId,
			'Owner revoked host from the portal',
			key,
			request.headers.get('cookie') ?? '',
			getEdgeUrl()
		);
		if (!result.ok) return fail(result.status, { message: result.message });

		// Show the new state without a full reload.
		const refreshed = await listInstallations(
			params.id,
			request.headers.get('cookie') ?? '',
			getEdgeUrl()
		);
		return {
			revoked: installationId,
			message: 'Revocation requested. The host loses access as soon as the POS syncs.',
			installations: refreshed.ok
				? refreshed.value.map((row) => ({ ...row, key: newIdempotencyKey() }))
				: null
		};
	}
};
