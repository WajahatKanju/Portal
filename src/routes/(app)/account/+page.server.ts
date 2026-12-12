import { fail } from '@sveltejs/kit';
import { createAccountClient } from '../../../lib/iam/account';
import { forwardSessionCookies } from '../../../lib/iam/cookies';
import { createPlatformClient } from '../../../lib/iam/platform';
import { getEdgeUrl } from '../../../lib/iam/runtime';
import { createWhatsAppClient, type WhatsAppStatus } from '../../../lib/iam/whatsapp';
import type { Actions, PageServerLoad } from './$types';

const field = (form: FormData, name: string): string => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

const boolField = (form: FormData, name: string) => form.get(name) === 'on' || form.get(name) === 'true';

/** The authenticator secret is the part the owner types if they cannot scan the QR. */
function secretFromUri(uri: string): string {
	try {
		return new URL(uri).searchParams.get('secret') ?? '';
	} catch {
		return '';
	}
}

export const load: PageServerLoad = async ({ locals, request }) => {
	const owner = locals.owner;
	if (!owner) {
		// The hook already redirects; this keeps the load honest if it is ever called directly.
		return {
			tenantId: '',
			assurance: 'none',
			emailVerificationRequired: false,
			accountRecoveryEnabled: false,
			businessName: '',
			mfa: false,
			whatsapp: null as WhatsAppStatus | null,
			whatsappFailure: null as string | null
		};
	}

	const edge = getEdgeUrl();
	const cookie = request.headers.get('cookie') ?? '';
	const tenant = await createPlatformClient({ baseUrl: edge, cookie }).tenant(owner.tenantId);

	let whatsapp: WhatsAppStatus | null = null;
	let whatsappFailure: string | null = null;
	// Platform only answers WhatsApp questions for an owner session with MFA.
	if (owner.assurance === 'mfa') {
		const result = await createWhatsAppClient({ baseUrl: edge, cookie }).status(owner.tenantId);
		if (result.ok) whatsapp = result.value;
		else whatsappFailure = result.failure.message;
	}

	return {
		tenantId: owner.tenantId,
		assurance: owner.assurance,
		emailVerificationRequired: owner.emailVerificationRequired ?? false,
		accountRecoveryEnabled: owner.accountRecoveryEnabled ?? false,
		businessName: tenant.ok && tenant.value ? tenant.value.displayName : '',
		mainShopId: tenant.ok && tenant.value ? tenant.value.mainShopId : '',
		mfa: owner.assurance === 'mfa',
		whatsapp,
		whatsappFailure
	};
};

const signedOut = () => fail(401, { message: 'Your session ended. Sign in again.' });

export const actions: Actions = {
	totpStart: async ({ locals, request }) => {
		if (!locals.owner) return signedOut();
		if (locals.owner.emailVerificationRequired) {
			return fail(403, { message: 'Verify your email first. Authenticator setup is locked until then.' });
		}
		const result = await createAccountClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).startTotp();
		if (!result.ok) return fail(403, { message: result.failure.message });
		return {
			totp: { uri: result.value.otpauthUri, secret: secretFromUri(result.value.otpauthUri) },
			message: 'Scan the QR code with your authenticator app, then enter the 6-digit code it shows.'
		};
	},

	totpConfirm: async ({ locals, request, cookies }) => {
		if (!locals.owner) return signedOut();
		const code = field(await request.formData(), 'code').trim();
		if (!/^\d{6}$/.test(code)) return fail(400, { totp: true, message: 'Enter the 6-digit code from the app.' });

		const result = await createAccountClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).confirmTotp(code);
		if (!result.ok) return fail(400, { totp: true, message: result.failure.message });

		// IAM answers with a stronger session token; the browser must receive it.
		forwardSessionCookies(result.value.setCookie, cookies);
		return { message: 'Authenticator enabled. Your session is now protected by MFA.', upgraded: true };
	},

	emailStart: async ({ locals, request }) => {
		if (!locals.owner) return signedOut();
		const email = field(await request.formData(), 'email').trim();
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return fail(400, { emailSent: false, message: 'Enter a valid email address.' });
		}
		const result = await createAccountClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).startEmail(email);
		if (!result.ok) return fail(400, { emailSent: false, message: result.failure.message });
		return { emailSent: true, email, message: `We sent a verification code to ${email}.` };
	},

	emailConfirm: async ({ locals, request }) => {
		if (!locals.owner) return signedOut();
		const code = field(await request.formData(), 'code').trim();
		if (!/^\d{6}$/.test(code)) return fail(400, { emailSent: true, message: 'Enter the 6-digit code from your email.' });
		const result = await createAccountClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).confirmEmail(code);
		if (!result.ok) return fail(400, { emailSent: true, message: result.failure.message });
		return { emailVerified: true, message: 'Email verified. You can set up your authenticator now.', upgraded: true };
	},

	recoveryCode: async ({ locals, request }) => {
		if (!locals.owner) return signedOut();
		const result = await createAccountClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).recoveryCode();
		if (!result.ok) return fail(403, { message: result.failure.message });
		return { recoveryCode: result.value.code, message: 'Save this code somewhere safe. It replaces any earlier one.' };
	},

	whatsappUpdate: async ({ locals, request }) => {
		if (!locals.owner) return signedOut();
		const form = await request.formData();
		const enabled = boolField(form, 'enabled');
		const result = await createWhatsAppClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).update(locals.owner.tenantId, {
			enabled,
			transactionalConsent: boolField(form, 'transactionalConsent'),
			optOutPolicy: boolField(form, 'optOutPolicy')
		});
		if (!result.ok) return fail(400, { whatsapp: true, message: result.failure.message });
		return {
			whatsapp: true,
			status: result.value,
			message: enabled ? 'Order updates are on.' : 'Order updates are paused.'
		};
	},

	whatsappPair: async ({ locals, request }) => {
		if (!locals.owner) return signedOut();
		const form = await request.formData();
		const result = await createWhatsAppClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).startPairing(locals.owner.tenantId, {
			transactionalConsent: boolField(form, 'transactionalConsent'),
			optOutPolicy: boolField(form, 'optOutPolicy')
		});
		if (!result.ok) return fail(400, { pairing: true, message: result.failure.message });
		return { pairing: true, state: result.value.state, qrPng: result.value.qrPng, message: 'Scan the code from WhatsApp.' };
	},

	whatsappUnlink: async ({ locals, request }) => {
		if (!locals.owner) return signedOut();
		const result = await createWhatsAppClient({
			baseUrl: getEdgeUrl(),
			cookie: request.headers.get('cookie') ?? ''
		}).unlink(locals.owner.tenantId);
		if (!result.ok) return fail(400, { whatsapp: true, message: result.failure.message });
		return { whatsapp: true, message: 'WhatsApp unlinked.' };
	}
};
