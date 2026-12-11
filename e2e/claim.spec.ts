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

test('a claim code issued in the portal binds one POS and refuses another', async ({ page, request }) => {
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

	// What the POS does: no cookie, just the code and a proof it owns.
	const redeem = (proof = 'a'.repeat(64)) =>
		request.post(`${MOCK_IAM}/v1/installations/redeem-claim-code`, {
			data: { claim_code: code, request_secret: proof }
		});
	const first = await redeem();
	expect(first.status()).toBe(200);
	const bound = (await first.json()) as { shop_id: string; installation_id: string };
	expect(bound.shop_id).toBe(shopId);

	// A POS retry with the same proof is idempotent: same installation, still 200.
	const retry = await redeem();
	expect(retry.status()).toBe(200);
	expect(((await retry.json()) as { installation_id: string }).installation_id).toBe(bound.installation_id);

	// A different host cannot take the code over.
	expect((await redeem('b'.repeat(64))).status()).toBe(403);

	await expect(page.getByRole('button', { name: 'Get a new code' })).toBeVisible();
});
