import { fail, redirect } from '@sveltejs/kit';
import { normalizePhone } from '../../../lib/auth/phone';
import { createRegisterClient } from '../../../lib/iam/register';
import { getEdgeUrl } from '../../../lib/iam/runtime';
import { isIdempotencyKey, newIdempotencyKey } from '../../../lib/shop/create';
import type { Actions, PageServerLoad } from './$types';

/**
 * The registration flow spans three services (Platform provisions, IAM proves the
 * WhatsApp number and sets the password, Platform activates). The unsigned setup
 * token carries the proof, so it is carried between steps in hidden fields exactly
 * like IAM's own owner page does.
 */
export interface RegisterFlow {
	tenantId: string;
	invitationId: string;
	setupToken: string;
	challengeId: string;
	phone: string;
	businessName: string;
	shopName: string;
	deliveryStatus: string;
	/** Present once the password is set and only Platform activation is left. */
	assertion?: string;
}

const field = (form: FormData, name: string): string => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

const readFlow = (form: FormData): RegisterFlow => ({
	tenantId: field(form, 'tenantId'),
	invitationId: field(form, 'invitationId'),
	setupToken: field(form, 'setupToken'),
	challengeId: field(form, 'challengeId'),
	phone: field(form, 'phone'),
	businessName: field(form, 'businessName'),
	shopName: field(form, 'shopName'),
	deliveryStatus: field(form, 'deliveryStatus'),
	assertion: field(form, 'assertion') || undefined
});

const hasFlow = (flow: RegisterFlow) => Boolean(flow.invitationId && flow.setupToken);

export const load: PageServerLoad = async ({ locals }) => {
	// Someone already signed in has no use for registration.
	if (locals.owner) redirect(303, '/shops');
	return { idempotencyKey: newIdempotencyKey() };
};

export const actions: Actions = {
	register: async ({ request }) => {
		const form = await request.formData();
		const businessName = field(form, 'businessName').trim();
		const shopName = field(form, 'shopName').trim();
		const rawPhone = field(form, 'phone').trim();
		const values = { businessName, shopName, phone: rawPhone };

		const phone = normalizePhone(rawPhone);
		if (!phone) {
			return fail(400, { step: 'details' as const, values, message: 'Enter a valid WhatsApp number, like 0300 1234567.' });
		}
		if (!businessName) {
			return fail(400, { step: 'details' as const, values, message: 'Enter your business name.' });
		}
		if (!shopName) {
			return fail(400, { step: 'details' as const, values, message: 'Enter a name for your first shop.' });
		}

		const key = field(form, 'idempotencyKey');
		if (!isIdempotencyKey(key)) {
			return fail(400, { step: 'details' as const, values, message: 'This page expired. Reload it and try again.' });
		}

		const client = createRegisterClient({ baseUrl: getEdgeUrl() });
		const registered = await client.register({ businessName, shopName, phone }, key);
		if (!registered.ok) {
			return fail(400, { step: 'details' as const, values, message: registered.failure.message });
		}

		const flow: RegisterFlow = {
			tenantId: registered.value.tenantId,
			invitationId: registered.value.invitationId,
			setupToken: registered.value.setupToken,
			challengeId: '',
			phone: registered.value.phone || phone,
			businessName: registered.value.businessName || businessName,
			shopName: registered.value.shopName || shopName,
			deliveryStatus: registered.value.deliveryStatus
		};

		// Ask IAM to send the WhatsApp code straight away. If delivery fails, the
		// verify step still renders and the owner can press resend.
		const started = await client.startSetup(flow.invitationId, flow.setupToken);
		if (started.ok) flow.challengeId = started.value.challengeId;

		return {
			step: 'verify' as const,
			flow,
			message: started.ok
				? `We sent a 6-digit code to ${flow.phone} on WhatsApp.`
				: 'Your account is reserved, but the WhatsApp code could not be sent yet. Press resend.'
		};
	},

	resend: async ({ request }) => {
		const flow = readFlow(await request.formData());
		if (!hasFlow(flow)) {
			return fail(400, { step: 'details' as const, values: null, message: 'Start registration again.' });
		}
		const client = createRegisterClient({ baseUrl: getEdgeUrl() });
		const started = await client.startSetup(flow.invitationId, flow.setupToken);
		if (!started.ok) {
			return fail(400, { step: 'verify' as const, flow, message: started.failure.message });
		}
		return {
			step: 'verify' as const,
			flow: { ...flow, challengeId: started.value.challengeId },
			message: `A new 6-digit code is on its way to ${flow.phone} on WhatsApp.`
		};
	},

	complete: async ({ request }) => {
		const form = await request.formData();
		const flow = readFlow(form);
		const code = field(form, 'code').trim();
		const password = field(form, 'password');
		if (!hasFlow(flow)) {
			return fail(400, { step: 'details' as const, values: null, message: 'Start registration again.' });
		}
		if (!/^\d{6}$/.test(code)) {
			return fail(400, { step: 'verify' as const, flow, message: 'Enter the 6-digit code from WhatsApp.' });
		}
		if (password.length < 12) {
			return fail(400, { step: 'verify' as const, flow, message: 'Use a password with at least 12 characters.' });
		}

		const client = createRegisterClient({ baseUrl: getEdgeUrl() });
		const completed = await client.completeSetup({
			invitationId: flow.invitationId,
			setupToken: flow.setupToken,
			challengeId: flow.challengeId,
			code,
			password
		});
		if (!completed.ok) {
			return fail(400, { step: 'verify' as const, flow, message: completed.failure.message });
		}

		const redeemed = await client.redeemSetup(flow.invitationId, flow.setupToken, completed.value.assertion);
		if (!redeemed.ok) {
			// The password is set; only activation is outstanding. Keep the assertion so
			// the owner can retry without proving the WhatsApp number again.
			return fail(502, {
				step: 'activate' as const,
				flow: { ...flow, assertion: completed.value.assertion, tenantId: completed.value.tenantId || flow.tenantId },
				message: 'Your password is saved, but the business could not be activated yet. Try again.'
			});
		}

		redirect(303, `/login?registered=1&phone=${encodeURIComponent(flow.phone)}`);
	},

	activate: async ({ request }) => {
		const flow = readFlow(await request.formData());
		if (!hasFlow(flow) || !flow.assertion) {
			return fail(400, { step: 'details' as const, values: null, message: 'Start registration again.' });
		}
		const client = createRegisterClient({ baseUrl: getEdgeUrl() });
		const redeemed = await client.redeemSetup(flow.invitationId, flow.setupToken, flow.assertion);
		if (!redeemed.ok) {
			return fail(502, { step: 'activate' as const, flow, message: redeemed.failure.message });
		}
		redirect(303, `/login?registered=1&phone=${encodeURIComponent(flow.phone)}`);
	}
};
