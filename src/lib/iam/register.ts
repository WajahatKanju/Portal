/**
 * Self-serve business registration. Platform provisions the tenant and first
 * shop and sends a WhatsApp code through IAM; IAM then sets the owner password
 * and activates the tenant. The portal never sees a password after this call,
 * and the setup token is only kept for the short registration flow.
 */
export type RegisterFailureCode =
	| 'account_exists'
	| 'invalid_phone'
	| 'invalid_name'
	| 'invalid_code'
	| 'invalid_password'
	| 'rate_limited'
	| 'unavailable'
	| 'invalid_request';

export interface RegisterFailure {
	code: RegisterFailureCode;
	message: string;
}
export type RegisterResult<T> = { ok: true; value: T } | { ok: false; failure: RegisterFailure };

export interface RegisterInput {
	businessName: string;
	shopName: string;
	phone: string;
}

export interface RegisteredTenant {
	tenantId: string;
	firstShopId: string;
	invitationId: string;
	setupToken: string;
	phone: string;
	businessName: string;
	shopName: string;
	deliveryStatus: string;
}

export interface SetupChallenge {
	challengeId: string;
}

export interface CompletedSetup {
	assertion: string;
	tenantId: string;
}

export interface RegisterClientOptions {
	baseUrl?: string;
	fetchFn?: typeof fetch;
}

const fail = (code: RegisterFailureCode, message: string): { ok: false; failure: RegisterFailure } => ({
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

function failureFor(status: number, body: Record<string, unknown>, stage: string): { ok: false; failure: RegisterFailure } {
	const raw = str(body.error);
	if (status === 409 || raw === 'account_exists') {
		return fail('account_exists', 'An account already exists for this WhatsApp number. Sign in instead.');
	}
	if (status === 429) return fail('rate_limited', 'Too many attempts. Wait a minute and try again.');
	if (status === 403 || raw === 'setup_rejected') {
		return fail('invalid_code', 'That code is wrong or expired. Request a new one.');
	}
	if (status === 400) {
		if (raw.includes('phone')) return fail('invalid_phone', 'Enter a valid WhatsApp number with its country code.');
		if (raw.includes('name')) return fail('invalid_name', 'Enter a valid business and shop name.');
		return fail('invalid_request', 'Check the details and try again.');
	}
	if (status === 404 || status === 405) {
		return fail('unavailable', `${stage} is not available on this server yet.`);
	}
	if (status === 401) return fail('invalid_code', 'That code is wrong or expired. Request a new one.');
	return fail('unavailable', 'The service is temporarily unavailable. Try again in a moment.');
}

export interface RegisterClient {
	register(input: RegisterInput, idempotencyKey: string): Promise<RegisterResult<RegisteredTenant>>;
	startSetup(invitationId: string, setupToken: string): Promise<RegisterResult<SetupChallenge>>;
	completeSetup(input: {
		invitationId: string;
		setupToken: string;
		challengeId: string;
		code: string;
		password: string;
	}): Promise<RegisterResult<CompletedSetup>>;
	redeemSetup(invitationId: string, setupToken: string, assertion: string): Promise<RegisterResult<null>>;
}

export function createRegisterClient(options: RegisterClientOptions = {}): RegisterClient {
	const base = (options.baseUrl ?? '').replace(/\/+$/, '');
	const doFetch = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

	async function post(path: string, body: unknown, key?: string): Promise<Response | null> {
		const headers: Record<string, string> = {
			Accept: 'application/json',
			'Content-Type': 'application/json'
		};
		if (key) headers['Idempotency-Key'] = key;
		try {
			return await doFetch(`${base}${path}`, {
				method: 'POST',
				headers,
				body: JSON.stringify(body),
				credentials: 'same-origin'
			});
		} catch {
			return null;
		}
	}

	return {
		async register(input, idempotencyKey) {
			const res = await post(
				'/pos/v1/register',
				{ business_name: input.businessName, shop_name: input.shopName, phone: input.phone },
				idempotencyKey
			);
			if (!res) return fail('unavailable', 'Could not reach the service. Check your connection and try again.');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body, 'Registration');
			const tenantId = str(body.tenant_id);
			const invitationId = str(body.invitation_id);
			const setupToken = str(body.setup_token);
			if (!tenantId || !invitationId || !setupToken) {
				return fail('unavailable', 'The service sent an unexpected reply. Try again.');
			}
			return {
				ok: true,
				value: {
					tenantId,
					firstShopId: str(body.first_shop_id),
					invitationId,
					setupToken,
					phone: str(body.phone, input.phone),
					businessName: str(body.business_name, input.businessName),
					shopName: str(body.shop_name, input.shopName),
					deliveryStatus: str(body.delivery_status)
				}
			};
		},

		async startSetup(invitationId, setupToken) {
			const res = await post('/v1/setup/start', { invitation_id: invitationId, setup_token: setupToken });
			if (!res) return fail('unavailable', 'Could not reach the service. Check your connection and try again.');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body, 'Registration');
			const challengeId = str(body.challenge_id);
			return challengeId
				? { ok: true, value: { challengeId } }
				: fail('unavailable', 'The service sent an unexpected reply. Try again.');
		},

		async completeSetup(input) {
			const res = await post('/v1/setup/complete', {
				invitation_id: input.invitationId,
				setup_token: input.setupToken,
				challenge_id: input.challengeId,
				code: input.code,
				password: input.password
			});
			if (!res) return fail('unavailable', 'Could not reach the service. Check your connection and try again.');
			const body = await readJson(res);
			if (!res.ok) {
				if (res.status === 400) {
					return fail('invalid_password', 'Use a password with 12+ characters, upper and lower case, a number and a symbol.');
				}
				return failureFor(res.status, body, 'Registration');
			}
			const assertion = str(body.assertion);
			return assertion
				? { ok: true, value: { assertion, tenantId: str(body.tenant_id) } }
				: fail('unavailable', 'The service sent an unexpected reply. Try again.');
		},

		async redeemSetup(invitationId, setupToken, assertion) {
			const res = await post('/v1/setup/redeem', {
				invitation_id: invitationId,
				setup_token: setupToken,
				assertion
			});
			if (!res) return fail('unavailable', 'Could not finish activation. Sign in and contact support.');
			if (!res.ok) return failureFor(res.status, await readJson(res), 'Registration');
			return { ok: true, value: null };
		}
	};
}
