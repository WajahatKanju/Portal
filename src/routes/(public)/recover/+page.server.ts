import { fail } from '@sveltejs/kit';
import { normalizePhone } from '../../../lib/auth/phone';
import { createAccountClient } from '../../../lib/iam/account';
import { createIamClient } from '../../../lib/iam/client';
import { forwardSessionCookies } from '../../../lib/iam/cookies';
import { getEdgeUrl } from '../../../lib/iam/runtime';
import type { Actions, PageServerLoad } from './$types';

/**
 * Password recovery has two independent proofs, mirroring IAM:
 *  - WhatsApp: a code to the number on the account.
 *  - Email: the verified address plus the recovery code created while signed in.
 * Neither step leaks whether an account exists; failures read the same either way.
 */
const field = (form: FormData, name: string): string => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

export const load: PageServerLoad = async () => ({ ready: true });

export const actions: Actions = {
	phoneStart: async ({ request }) => {
		const value = field(await request.formData(), 'phone').trim();
		const phone = normalizePhone(value);
		if (!phone) {
			return fail(400, {
				step: 'phone' as const,
				phone: value,
				message: 'Enter the WhatsApp number on the account, like 0300 1234567.'
			});
		}
		const client = createAccountClient({ baseUrl: getEdgeUrl() });
		const started = await client.startPhoneRecovery(phone);
		if (!started.ok) {
			return fail(400, { step: 'phone' as const, phone: value, message: started.failure.message });
		}
		return {
			step: 'phoneCode' as const,
			phone,
			challengeId: started.value.challengeId,
			message: 'If that number belongs to an account, a 6-digit code is on its way on WhatsApp.'
		};
	},

	phoneComplete: async ({ request, cookies }) => {
		const form = await request.formData();
		const phone = field(form, 'phone');
		const challengeId = field(form, 'challengeId');
		const code = field(form, 'code').trim();
		const password = field(form, 'password');
		const back = { step: 'phoneCode' as const, phone, challengeId };
		if (!phone || !challengeId) {
			return fail(400, { step: 'phone' as const, phone: '', message: 'Start the reset again.' });
		}
		if (!/^\d{6}$/.test(code)) return fail(400, { ...back, message: 'Enter the 6-digit code from WhatsApp.' });
		if (password.length < 12) return fail(400, { ...back, message: 'Use a new password with at least 12 characters.' });

		const client = createAccountClient({ baseUrl: getEdgeUrl() });
		const done = await client.completePhoneRecovery({ phone, challengeId, code, password });
		if (!done.ok) return fail(400, { ...back, message: done.failure.message });
		// IAM revokes every session after a password reset; mirror that here.
		forwardSessionCookies(done.value.setCookie, cookies);
		return { step: 'done' as const, phone, message: 'Password updated. Sign in with your new password.' };
	},

	emailStart: async ({ request }) => {
		const form = await request.formData();
		const rawPhone = field(form, 'phone').trim();
		const email = field(form, 'email').trim();
		const phone = normalizePhone(rawPhone);
		if (!phone) {
			return fail(400, {
				step: 'email' as const,
				values: { phone: rawPhone, email },
				message: 'Enter the WhatsApp number on the account, like 0300 1234567.'
			});
		}
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return fail(400, {
				step: 'email' as const,
				values: { phone: rawPhone, email },
				message: 'Enter the email address you verified for this account.'
			});
		}

		const edge = getEdgeUrl();
		const found = await createIamClient({ baseUrl: edge }).tenantByPhone(phone);
		if (!found.ok || !found.value) {
			return fail(400, {
				step: 'email' as const,
				values: { phone: rawPhone, email },
				message: 'Those details do not match an account. Check the number and email.'
			});
		}

		const client = createAccountClient({ baseUrl: edge });
		const started = await client.startEmailRecovery({ tenantId: found.value.tenantId, email });
		if (!started.ok) {
			return fail(400, {
				step: 'email' as const,
				values: { phone: rawPhone, email },
				message: started.failure.message
			});
		}
		return {
			step: 'emailCode' as const,
			tenantId: found.value.tenantId,
			phone,
			email,
			message: 'If those details match a verified account, a recovery code is on its way by email.'
		};
	},

	emailComplete: async ({ request, cookies }) => {
		const form = await request.formData();
		const tenantId = field(form, 'tenantId');
		const phone = field(form, 'phone');
		const email = field(form, 'email');
		const emailCode = field(form, 'emailCode').trim();
		const recoveryCode = field(form, 'recoveryCode').trim();
		const password = field(form, 'password');
		const back = { step: 'emailCode' as const, tenantId, phone, email };
		if (!tenantId || !email) return fail(400, { step: 'email' as const, values: null, message: 'Start the reset again.' });
		if (!/^\d{6}$/.test(emailCode)) {
			return fail(400, { ...back, message: 'Enter the 6-digit code sent to your email.' });
		}
		if (!recoveryCode) return fail(400, { ...back, message: 'Enter the recovery code you saved.' });
		if (password.length < 12) return fail(400, { ...back, message: 'Use a new password with at least 12 characters.' });

		const client = createAccountClient({ baseUrl: getEdgeUrl() });
		const done = await client.completeEmailRecovery({ tenantId, email, emailCode, password, recoveryCode });
		if (!done.ok) return fail(400, { ...back, message: done.failure.message });
		forwardSessionCookies(done.value.setCookie, cookies);
		return { step: 'done' as const, phone, message: 'Password updated. Sign in with your new password.' };
	}
};
