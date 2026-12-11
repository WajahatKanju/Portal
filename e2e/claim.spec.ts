import { expect, test } from '@playwright/test';
import { resetMock } from './helpers';
// Claim codes need MFA, so this owner signs in with the authenticator code.
import { OWNER_WITH_TOTP as OWNER, signInMfa as signIn } from './auth';

const MOCK_IAM = 'http://127.0.0.1:8282';

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await signIn(page);
});

test('a claim code issued in the portal works once on the POS side', async ({ page, request }) => {
	// The signed-in session sees its own business through the dev proxy.
	const tenant = await page.request.get(`/v1/tenants/${OWNER.tenantId}`);
	expect(tenant.ok()).toBe(true);
	const { shops } = (await tenant.json()) as { shops: { id: string; main: boolean }[] };
	const shopId = shops.find((s) => s.main)!.id;

	await page.goto(`/shops/${shopId}`);
	await page.getByRole('button', { name: 'Get claim code' }).click();
	const code = (await page.locator('code.code').innerText()).trim();
	expect(code).toMatch(/^[a-f0-9]{32}$/);
	await expect(page.getByText(/Expires at/)).toBeVisible();

	// What the POS does: no cookie, just the code.
	const redeem = () =>
		request.post(`${MOCK_IAM}/v1/installations/redeem-claim-code`, {
			data: { claim_code: code, request_secret: 'a'.repeat(64) }
		});
	const first = await redeem();
	expect(first.status()).toBe(200);
	expect(((await first.json()) as { shop_id: string }).shop_id).toBe(shopId);
	expect((await redeem()).status()).toBe(410);

	await expect(page.getByRole('button', { name: 'Get a new code' })).toBeVisible();
});
