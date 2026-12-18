/**
 * Client for the owner sign-in surface that the edge (Caddy) exposes in front
 * of IAM and Platform. Mirrors what IAM's own owner page does.
 *
 *   browser  → createIamClient()                         relative URLs, the browser sends the cookie
 *   server   → createIamClient({ baseUrl, cookie })      absolute edge URL, cookie forwarded by hand
 *
 * No imports on purpose, so it runs anywhere.
 */

export type IamFailureCode =
	| 'no_account'
	| 'invalid_credentials'
	| 'authenticator_required'
	| 'rate_limited'
	| 'invalid_request'
	| 'unavailable';

export interface IamFailure {
	code: IamFailureCode;
	message: string;
}

export type IamResult<T> = { ok: true; value: T } | { ok: false; failure: IamFailure };

export interface SignInInput {
	tenantId: string;
	phone: string;
	password: string;
	/** Six-digit authenticator code. Send it when IAM answers authenticator_required. */
	totpCode?: string;
	/** Keep the session for 24 hours. Sent only when ticked, and only where the IAM edge supports it. */
	remember?: boolean;
}

export interface SignedIn {
	/** IAM wants a stronger factor before this session is fully trusted. */
	stepUpRequired: boolean;
	assurance: string;
}

export interface IamSession {
	tenantId: string;
	assurance: string;
	emailVerificationRequired: boolean;
	accountRecoveryEnabled: boolean;
}

export interface IamClient {
	tenantByPhone(phone: string): Promise<IamResult<{ tenantId: string }>>;
	signIn(input: SignInInput): Promise<IamResult<SignedIn>>;
	/** ok(null) means "not signed in", which is a normal answer and not a failure. */
	session(): Promise<IamResult<IamSession | null>>;
	logout(): Promise<IamResult<null>>;
}

export interface IamClientOptions {
	/** Edge origin without a trailing slash. Empty means same-origin (browser). */
	baseUrl?: string;
	/** Raw Cookie header to forward (server-side calls only). */
	cookie?: string;
	fetchFn?: typeof fetch;
}

const MESSAGES: Record<IamFailureCode, string> = {
	no_account: 'We could not find an account for this number.',
	invalid_credentials: 'Wrong phone number or password.',
	authenticator_required: 'Enter the 6-digit code from your authenticator app.',
	rate_limited: 'Too many attempts. Wait a minute and try again.',
	invalid_request: 'Something in the request was not valid. Check your details and try again.',
	unavailable: 'Sign-in is temporarily unavailable. Try again in a moment.'
};

const fail = (code: IamFailureCode): { ok: false; failure: IamFailure } => ({
	ok: false,
	failure: { code, message: MESSAGES[code] }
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

export function createIamClient(options: IamClientOptions = {}): IamClient {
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

	return {
		async tenantByPhone(phone) {
			const res = await call(`/pos/v1/tenant-by-phone?phone=${encodeURIComponent(phone)}`);
			if (!res) return fail('unavailable');
			if (res.status === 404) return fail('no_account');
			if (res.status === 429) return fail('rate_limited');
			if (res.status === 400) return fail('invalid_request');
			if (!res.ok) return fail('unavailable');
			const tenantId = str((await readJson(res)).tenant_id);
			return tenantId ? { ok: true, value: { tenantId } } : fail('unavailable');
		},

		async signIn(input) {
			const body: Record<string, string | boolean> = {
				tenant_id: input.tenantId,
				phone: input.phone,
				password: input.password
			};
			if (input.totpCode) body.totp_code = input.totpCode;
			// IAM rejects fields it does not know, so this goes out only when the owner asked for it.
			if (input.remember) body.remember = true;

			const res = await call('/v1/sign-in', { method: 'POST', body: JSON.stringify(body) });
			if (!res) return fail('unavailable');
			if (res.status === 429) return fail('rate_limited');
			if (res.status === 400 || res.status === 415) return fail('invalid_request');
			if (res.status === 401) {
				const code = str((await readJson(res)).error);
				return fail(code === 'authenticator_required' ? 'authenticator_required' : 'invalid_credentials');
			}
			if (!res.ok) return fail('unavailable');
			const json = await readJson(res);
			return {
				ok: true,
				value: { stepUpRequired: json.step_up_required === true, assurance: str(json.assurance) }
			};
		},

		async session() {
			const res = await call('/v1/sessions/current');
			if (!res) return fail('unavailable');
			if (res.status === 401 || res.status === 403) return { ok: true, value: null };
			if (!res.ok) return fail('unavailable');
			const json = await readJson(res);
			const tenantId = str(json.tenant_id);
			if (!tenantId) return { ok: true, value: null };
			return {
				ok: true,
				value: {
					tenantId,
					assurance: str(json.assurance),
					emailVerificationRequired: json.email_verification_required === true,
					accountRecoveryEnabled: json.account_recovery_enabled === true
				}
			};
		},

		async logout() {
			const res = await call('/v1/sessions/logout', { method: 'POST' });
			if (!res) return fail('unavailable');
			// 401 means the session was already gone: that is the outcome we wanted.
			if (res.ok || res.status === 401) return { ok: true, value: null };
			return fail('unavailable');
		}
	};
}
