/**
 * Hosted IAM account commands used by the portal: authenticator enrolment,
 * email verification, recovery codes and password recovery. Every call uses
 * the live `__Host-iam-session` cookie through the same edge as sign-in.
 */
import type { IamClientOptions, IamFailure, IamFailureCode, IamResult } from './client';

export interface AccountClient {
	startTotp(): Promise<IamResult<{ otpauthUri: string }>>;
	/** Raw Set-Cookie headers are returned so the caller can pass the upgraded session on. */
	confirmTotp(code: string): Promise<IamResult<{ assurance: string; setCookie: string[] }>>;
	startEmail(email: string): Promise<IamResult<null>>;
	confirmEmail(code: string): Promise<IamResult<{ assurance: string }>>;
	recoveryCode(): Promise<IamResult<{ code: string }>>;
	startPhoneRecovery(phone: string): Promise<IamResult<{ challengeId: string }>>;
	completePhoneRecovery(input: {
		phone: string;
		challengeId: string;
		code: string;
		password: string;
	}): Promise<IamResult<{ setCookie: string[] }>>;
	startEmailRecovery(input: { tenantId: string; email: string }): Promise<IamResult<null>>;
	completeEmailRecovery(input: {
		tenantId: string;
		email: string;
		emailCode: string;
		password: string;
		recoveryCode: string;
	}): Promise<IamResult<{ setCookie: string[] }>>;
}

const fail = (code: IamFailureCode, message: string): { ok: false; failure: IamFailure } => ({
	ok: false,
	failure: { code, message }
});

async function readJson(res: Response): Promise<Record<string, unknown>> {
	try {
		const body: unknown = await res.json();
		return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
	} catch {
		return {};
	}
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

/** Node exposes all Set-Cookie lines; a response without it has no cookies to pass on. */
const setCookies = (res: Response): string[] =>
	(res.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];

export function createAccountClient(options: IamClientOptions = {}): AccountClient {
	const base = (options.baseUrl ?? '').replace(/\/+$/, '');
	const doFetch = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

	async function call(path: string, init: RequestInit = {}): Promise<Response | null> {
		const headers: Record<string, string> = { Accept: 'application/json' };
		if (init.body) headers['Content-Type'] = 'application/json';
		if (options.cookie) headers.Cookie = options.cookie;
		try {
			return await doFetch(`${base}${path}`, { ...init, headers, credentials: 'same-origin' });
		} catch {
			return null;
		}
	}

	/** Maps the small set of answers these commands share. */
	function failureFor(status: number, body: Record<string, unknown>): { ok: false; failure: IamFailure } {
		const raw = str(body.error);
		if (status === 429) return fail('rate_limited', 'Too many attempts. Wait a minute and try again.');
		if (status === 401) return fail('invalid_credentials', 'Your session ended. Sign in again.');
		if (status === 403) {
			if (raw === 'authenticator_enrollment_unavailable') {
				return fail('invalid_request', 'Authenticator setup is not available on this account.');
			}
			return fail('invalid_request', 'Sign in again with your authenticator code and try this again.');
		}
		if (status === 404 || status === 405) {
			return fail('unavailable', 'This account feature is not available on this server yet.');
		}
		if (status === 400) return fail('invalid_request', 'Check the details and try again.');
		return fail('unavailable', 'The account service is temporarily unavailable. Try again in a moment.');
	}

	return {
		async startTotp() {
			const res = await call('/v1/mfa/totp/start', { method: 'POST', body: '{}' });
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			const uri = str(body.otpauth_uri);
			return uri
				? { ok: true, value: { otpauthUri: uri } }
				: fail('unavailable', 'The account service sent an unexpected reply.');
		},

		async confirmTotp(code) {
			const res = await call('/v1/mfa/totp/confirm', { method: 'POST', body: JSON.stringify({ code }) });
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			const body = await readJson(res);
			if (!res.ok) {
				if (res.status === 401) return fail('invalid_credentials', 'That code is wrong or expired.');
				return failureFor(res.status, body);
			}
			return { ok: true, value: { assurance: str(body.assurance, 'mfa'), setCookie: setCookies(res) } };
		},

		async startEmail(email) {
			const res = await call('/v1/account/email/start', { method: 'POST', body: JSON.stringify({ email }) });
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			if (!res.ok) return failureFor(res.status, await readJson(res));
			return { ok: true, value: null };
		},

		async confirmEmail(code) {
			const res = await call('/v1/account/email/confirm', { method: 'POST', body: JSON.stringify({ code }) });
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			return { ok: true, value: { assurance: str(body.assurance) } };
		},

		async recoveryCode() {
			const res = await call('/v1/account/recovery-code', { method: 'POST', body: '{}' });
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			const code = str(body.recovery_code);
			return code
				? { ok: true, value: { code } }
				: fail('unavailable', 'The account service sent an unexpected reply.');
		},

		async startPhoneRecovery(phone) {
			const res = await call('/v1/account/recovery/phone/start', {
				method: 'POST',
				body: JSON.stringify({ phone })
			});
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			const challengeId = str(body.challenge_id);
			return challengeId
				? { ok: true, value: { challengeId } }
				: fail('unavailable', 'The account service sent an unexpected reply.');
		},

		async completePhoneRecovery(input) {
			const res = await call('/v1/account/recovery/phone/complete', {
				method: 'POST',
				body: JSON.stringify({
					phone: input.phone,
					challenge_id: input.challengeId,
					code: input.code,
					password: input.password
				})
			});
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			if (!res.ok) {
				const body = await readJson(res);
				if (res.status === 401 || res.status === 403) {
					return fail('invalid_credentials', 'That code is wrong or expired. Request another one.');
				}
				return failureFor(res.status, body);
			}
			return { ok: true, value: { setCookie: setCookies(res) } };
		},

		async startEmailRecovery(input) {
			const res = await call('/v1/account/recovery/start', {
				method: 'POST',
				body: JSON.stringify({ tenant_id: input.tenantId, email: input.email })
			});
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			if (!res.ok) return failureFor(res.status, await readJson(res));
			return { ok: true, value: null };
		},

		async completeEmailRecovery(input) {
			const res = await call('/v1/account/recovery/complete', {
				method: 'POST',
				body: JSON.stringify({
					tenant_id: input.tenantId,
					email: input.email,
					email_code: input.emailCode,
					password: input.password,
					recovery_code: input.recoveryCode
				})
			});
			if (!res) return fail('unavailable', 'Could not reach the account service. Try again.');
			if (!res.ok) {
				const body = await readJson(res);
				if (res.status === 401 || res.status === 403) {
					return fail('invalid_credentials', 'Recovery failed. Check the codes and password.');
				}
				return failureFor(res.status, body);
			}
			return { ok: true, value: { setCookie: setCookies(res) } };
		}
	};
}
