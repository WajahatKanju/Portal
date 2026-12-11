import type { Page } from '@playwright/test';
import { OWNERS, PASSWORD, TOTP_CODE } from '../dev/mock-iam/handler';

/** The mock owner without an authenticator: signs in with the password alone. */
export const OWNER = OWNERS[0];
/** The mock owner who also needs the authenticator code. */
export const OWNER_WITH_TOTP = OWNERS[1];
export { PASSWORD };

/**
 * Signs the browser in through the mock edge, the same /v1/sign-in call the login form makes,
 * so the session cookie lands in this page's context. No UI clicks, no waiting.
 */
export async function signIn(page: Page, owner = OWNER) {
	const res = await page.request.post('/v1/sign-in', {
		data: { tenant_id: owner.tenantId, phone: owner.phone, password: PASSWORD }
	});
	if (!res.ok()) throw new Error(`mock sign-in failed with HTTP ${res.status()}`);
}

/** Same as signIn, with the authenticator code: for pages that need an MFA session. */
export async function signInMfa(page: Page, owner = OWNER_WITH_TOTP) {
	const res = await page.request.post('/v1/sign-in', {
		data: { tenant_id: owner.tenantId, phone: owner.phone, password: PASSWORD, totp_code: TOTP_CODE }
	});
	if (!res.ok()) throw new Error(`mock MFA sign-in failed with HTTP ${res.status()}`);
}
