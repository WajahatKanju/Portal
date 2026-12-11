import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { TOTP_CODE } from '../dev/mock-iam/handler';
import { OWNER, OWNER_WITH_TOTP, PASSWORD } from '../e2e/auth';
import { resetMock } from '../e2e/helpers';
import { SPEED, hold, pace, say, sweep, type } from './tour-kit';

const MOCK_IAM = 'http://127.0.0.1:8282';
const MOCK_SYNC = 'http://localhost:8181';
const TAKE_THE_WHEEL = process.env.WHEEL === '1';
const SHOP_NAME = 'Wajahat General Store';
const SALE = { order_id: 'ORDER-2024-001', total_minor: '245000' };

test.use({
	launchOptions: { slowMo: pace(120) },
	permissions: ['clipboard-read', 'clipboard-write']
});

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
});

const signInButton = (page: Page) => page.getByRole('button', { name: /^sign in$/i });

async function enterCredentials(page: Page, phone: string) {
	await type(page.getByLabel('Mobile number'), phone.replace('+92', '0'));
	await type(page.getByLabel('Password'), PASSWORD);
	await signInButton(page).click();
}

async function signInPasswordOnly(page: Page) {
	await page.goto('/shops');
	await say(page, '1/7  Sign in with password only (no authenticator yet)');
	await hold(page);
	await type(page.getByLabel('Mobile number'), OWNER.phone.replace('+92', '0'));
	await type(page.getByLabel('Password'), PASSWORD);
	await signInButton(page).click();
	await expect(page).toHaveURL(/\/shops$/);
	await hold(page, 1500);
}

async function showAccountSecurityGate(page: Page) {
	await page.goto('/create-storefront');
	await say(page, '2/7  Creating a shop first asks us to secure the account');
	await hold(page);

	await expect(page.getByRole('heading', { name: 'Secure your account first' })).toBeVisible();
	await expect(page.getByText('Adding a shop needs an account protected by an authenticator app.')).toBeVisible();
	await page.getByRole('link', { name: 'Finish account setup' }).click();
	await expect(page.getByRole('heading', { name: 'Finish securing your account' })).toBeVisible();
}

async function createShop(page: Page) {
	await page.goto('/create-storefront');
	await say(page, '4/7  Create a shop — watch the live preview as you type');
	await hold(page);

	const name = page.getByLabel('Shop or organisation name');
	const preview = page.getByRole('figure', { name: /storefront preview/i });
	const submit = page.getByRole('button', { name: 'Create storefront' });

	await type(name, SHOP_NAME);
	await expect(preview).toContainText(SHOP_NAME);
	await say(page, 'Live preview shows the shop name');
	await sweep(page, preview);
	await hold(page, 1500);

	await submit.click();
	await expect(page).toHaveURL(/\/shops\/[0-9a-f-]{36}$/);
	await expect(page.getByRole('heading', { name: SHOP_NAME })).toBeVisible();
	const platformShopId = new URL(page.url()).pathname.split('/').pop()!;

	// Save the shop in the browser registry so the dashboard can find it.
	await page.evaluate(({ id, name }) => {
		const existing = JSON.parse(localStorage.getItem('portal.shops.v1') ?? '[]');
		if (!existing.some((s: { shopId: string }) => s.shopId === id)) {
			existing.push({ shopId: id, name, storefrontUrl: `https://${id}.portal.test`, domainType: 'subdomain', addedAt: new Date().toISOString() });
			localStorage.setItem('portal.shops.v1', JSON.stringify(existing));
		}
	}, { id: platformShopId, name: SHOP_NAME });

	await say(page, 'Shop created in Platform — landed on the shop page');
	await hold(page, 2000);
	return platformShopId;
}

async function enrollTotp(page: Page) {
	await say(page, '3/7  Account — enroll an authenticator app (TOTP)');
	await hold(page);

	await expect(page.getByText('Password only')).toBeVisible();
	await hold(page);

	await page.getByRole('button', { name: 'Set up authenticator' }).click();
	const qr = page.getByRole('img', { name: 'Authenticator setup QR code' });
	await expect(qr).toBeVisible();
	await say(page, 'QR code rendered — scannable by an authenticator app');
	await sweep(page, qr);
	await hold(page, 2000);

	// Wrong code keeps the QR
	await page.getByLabel('6-digit code').fill('000000');
	await page.getByRole('button', { name: 'Enable authenticator' }).click();
	await expect(page.getByText('That code is wrong or expired.')).toBeVisible();
	await expect(qr).toBeVisible();
	await say(page, 'Wrong code refused — the QR key stays on screen');
	await hold(page, 1500);

	// Right code enables MFA
	await page.getByLabel('6-digit code').fill(TOTP_CODE);
	await page.getByRole('button', { name: 'Enable authenticator' }).click();
	await expect(page.getByText('Protected with MFA')).toBeVisible();
	await expect(qr).toHaveCount(0);
	await say(page, 'Authenticator enabled — account is now MFA-protected');
	await hold(page, 2000);
}

async function seedShopInSync(shopName: string) {
	// Mirror the shop in the mock sync so the dashboard can show its live status.
	const res = await fetch(`${MOCK_SYNC}/v1/shops`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ name: shopName, domain_type: 'subdomain' })
	});
	const body = await res.json();
	return (body as { data?: { shop_id: string } }).data?.shop_id;
}

async function getClaimCode(page: Page, shopId: string) {
	await say(page, '5/7  Get a claim code for the POS');
	await hold(page);

	await page.getByRole('button', { name: 'Get claim code' }).click();
	const code = page.locator('code').first();
	await expect(code).toBeVisible();
	const claim_code = (await code.innerText()).trim();
	await say(page, `Claim code: ${claim_code}`);
	await sweep(page, code);
	await hold(page, 1500);

	// Simulate the POS redeeming the code
	const redeem = () =>
		page.request.post(`${MOCK_IAM}/v1/installations/redeem-claim-code`, {
			data: { claim_code, request_secret: 'a'.repeat(64) }
		});
	expect((await redeem()).status()).toBe(200);
	await say(page, 'POS redeemed the claim code and is now linked');
	await hold(page, 1500);
}

async function checkDashboard(page: Page, syncShopId: string) {
	await say(page, '6/7  Dashboard shows the shop and its link status');
	await hold(page);

	await page.goto(`/dashboard/${syncShopId}`);
	await expect(page.getByRole('heading', { name: SHOP_NAME })).toBeVisible();
	await expect(page.getByRole('status').filter({ hasText: 'Waiting for POS' })).toBeVisible();
	await sweep(page, page.getByRole('heading', { name: SHOP_NAME }));
	await hold(page, 1500);

	// Mark the shop as linked in the mock sync
	await page.request.post(`${MOCK_SYNC}/__mock/link`, { data: { linked: true } });
	await page.getByRole('button', { name: 'Refresh' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'POS linked' })).toBeVisible();
	await say(page, 'POS is now linked');
	await hold(page, 2000);
}

async function whatsAppPairing(page: Page, shopId: string) {
	await say(page, '7/7  WhatsApp — link a sender, enable order updates');
	await hold(page);
	const consent = page.getByLabel('Customers agreed to transactional messages');
	const optOut = page.getByLabel('We honour opt-outs');
	await expect(consent).toBeVisible();
	await expect(optOut).toBeVisible();
	await consent.check();
	await optOut.check();
	await hold(page);

	await page.getByRole('button', { name: 'Link WhatsApp' }).click();
	const pairingQr = page.getByRole('img', { name: 'WhatsApp pairing QR code' });
	await expect(pairingQr).toBeVisible();
	await say(page, 'WhatsApp pairing QR code shown — scan from WhatsApp → Linked devices');
	await sweep(page, pairingQr);
	await hold(page, 2000);

	await page.getByRole('button', { name: 'Cancel' }).click();
	await expect(pairingQr).toHaveCount(0);

	// Enqueue a mock WhatsApp message and watch the queue
	await page.request.post(`${MOCK_IAM}/__mock/enqueue`, {
		data: { shop_id: shopId, kind: 'order_confirmation', order_id: SALE.order_id, recipient: '+923001234567' }
	});
	await page.goto('/account');
	await hold(page);
	const queue = page.getByTestId('mock-messages');
	await expect(queue).toContainText(SALE.order_id);
	await expect(queue).toContainText('queued');
	await say(page, 'Message queue shows the order confirmation as queued');
	await sweep(page, queue);
	await hold(page, 1500);

	// Mark it delivered
	await page.getByRole('button', { name: 'Mark delivered' }).first().click();
	await expect(queue).toContainText('delivered');
	await say(page, 'Message advanced to delivered');
	await hold(page, 1500);
}

test('full owner journey — sign in, shop, claim code, dashboard, TOTP, WhatsApp', async ({ page, request }) => {
	test.setTimeout(TAKE_THE_WHEEL ? 0 : 300_000 / Math.min(SPEED, 1));

	await signInPasswordOnly(page);
	await showAccountSecurityGate(page);
	await enrollTotp(page);
	const platformShopId = await createShop(page);
	const syncShopId = await seedShopInSync(SHOP_NAME);

	// Save the sync shop in the browser registry too (dashboard looks there first).
	await page.evaluate(({ id, name }) => {
		const existing = JSON.parse(localStorage.getItem('portal.shops.v1') ?? '[]');
		if (!existing.some((s: { shopId: string }) => s.shopId === id)) {
			existing.push({ shopId: id, name, storefrontUrl: `https://${id}.portal.test`, domainType: 'subdomain', addedAt: new Date().toISOString() });
			localStorage.setItem('portal.shops.v1', JSON.stringify(existing));
		}
	}, { id: syncShopId, name: SHOP_NAME });

	await getClaimCode(page, platformShopId);
	await checkDashboard(page, syncShopId);
	await whatsAppPairing(page, syncShopId);

	if (TAKE_THE_WHEEL) {
		await say(page, 'Your turn. Explore anything. Press Resume in the Playwright window to finish');
		await page.pause();
		return;
	}

	await say(page, 'Done — every part of the app has been exercised');
	await hold(page, 4000);
});
