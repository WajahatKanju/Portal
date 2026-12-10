#!/usr/bin/env bash
# Adds the full owner journey as a visible, narrated drive. Run from server/portal after drive.sh.
#   npm run journey            watch it
#   SPEED=2 npm run journey    faster
#   WHEEL=1 npm run journey    stop at the live sales page and take over
set -euo pipefail

[[ -f package.json && -f live/tour-kit.ts && -f dev/mock-iam/handler.ts ]] ||
	{ echo "Run this from server/portal (after drive.sh)" >&2; exit 1; }

cat > live/journey.tour.ts <<'TS'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { TOTP_CODE } from '../dev/mock-iam/handler';
import { OWNER, OWNER_WITH_TOTP, PASSWORD } from '../e2e/auth';
import { resetMock } from '../e2e/helpers';
import { SPEED, hold, pace, say, showPointer, sweep, type } from './tour-kit';

const MOCK_IAM = 'http://127.0.0.1:8282';
const TAKE_THE_WHEEL = process.env.WHEEL === '1';
const SHOP_NAME = 'Journey Boutique';
const SALES = [
	{ order_id: 'ORDER-1001', total_minor: '245000' },
	{ order_id: 'ORDER-1002', total_minor: '89900' },
	{ order_id: 'ORDER-1003', total_minor: '1250000' }
];

test.use({
	launchOptions: { slowMo: pace(120) },
	permissions: ['clipboard-read', 'clipboard-write']
});

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await showPointer(page);
});

const signInButton = (page: Page) => page.getByRole('button', { name: /^sign in$/i });

async function enterCredentials(page: Page, phone: string) {
	await type(page.getByLabel('Mobile number'), phone.replace('+92', '0'));
	await type(page.getByLabel('Password'), PASSWORD);
	await signInButton(page).click();
}

async function signInWithAuthenticator(page: Page) {
	await page.goto('/shops');
	await say(page, '1. A private page sends us to sign in');
	await hold(page);
	await enterCredentials(page, OWNER_WITH_TOTP.phone);

	const code = page.getByLabel('Authenticator code');
	await expect(code).toBeVisible();
	await say(page, '2. This account has an authenticator, so a code is asked for');
	await hold(page);
	await type(code, '000000');
	await signInButton(page).click();
	await expect(page.getByRole('alert')).toContainText('Wrong phone number or password');
	await say(page, 'A wrong code is refused');
	await hold(page, 1200);

	await type(page.getByLabel('Password'), PASSWORD);
	await type(code, TOTP_CODE);
	await say(page, 'The right code lets us in');
	await signInButton(page).click();
	await expect(page).toHaveURL(/\/shops$/);
}

/** Returns the new shop's id. */
async function createShop(page: Page) {
	await page.goto('/create-storefront');
	await say(page, '3. Creating a shop');
	await type(page.getByLabel('Shop or organisation name'), SHOP_NAME);
	await page.getByRole('button', { name: 'Create storefront' }).click();
	await expect(page).toHaveURL(/\/shops\/[0-9a-f-]{36}$/);
	return new URL(page.url()).pathname.split('/').pop()!;
}

/** Plays the POS: redeems the code the owner sees on screen. */
async function connectPos(page: Page, request: APIRequestContext) {
	await say(page, '4. Getting a one-time claim code for the POS');
	await page.getByRole('button', { name: 'Get claim code' }).click();
	const code = page.locator('code').first();
	await expect(code).toBeVisible();
	const claim_code = (await code.innerText()).trim();
	await hold(page, 1200);

	const redeem = () => request.post(`${MOCK_IAM}/v1/installations/redeem-claim-code`, { data: { claim_code } });
	expect((await redeem()).status()).toBe(200);
	await say(page, '5. Simulated POS used the code and is connected');
	await hold(page, 1500);
	expect((await redeem()).status()).toBe(410);
	await say(page, 'The same code a second time is refused');
	await hold(page, 1500);
}

async function sellAndWatch(page: Page, request: APIRequestContext, shop_id: string) {
	const panel = page.getByRole('region', { name: 'Live sales' });
	await panel.scrollIntoViewIfNeeded();
	await expect(page.getByTestId('monitor-state')).toHaveText('Live');
	await say(page, '6. Live sales is connected. Now the POS makes sales');
	await hold(page, 1500);

	for (const sale of SALES) {
		const res = await request.post(`${MOCK_IAM}/__mock/sale`, { data: { shop_id, currency: 'PKR', ...sale } });
		expect(res.ok()).toBe(true);
		await expect(page.getByTestId('monitor-sales')).toContainText(sale.order_id);
		await say(page, `Sale ${sale.order_id} appeared without a refresh`);
		await sweep(page, panel);
		await hold(page, 1200);
	}
}

async function showPasswordOnlyLimit(page: Page) {
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login$/);
	await say(page, '7. Now an owner without an authenticator');
	await enterCredentials(page, OWNER.phone);
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
	await page.goto('/shops');
	await page.getByRole('article').first().click();
	await expect(page.getByTestId('monitor-blocked')).toContainText('authenticator code');
	await page.getByTestId('monitor-blocked').scrollIntoViewIfNeeded();
	await say(page, 'Live sales stay locked without the authenticator');
	await hold(page, 3000);
}

test('the whole owner journey', async ({ page, request }) => {
	test.setTimeout(TAKE_THE_WHEEL ? 0 : 240_000 / Math.min(SPEED, 1));

	await signInWithAuthenticator(page);
	const shopId = await createShop(page);
	await connectPos(page, request);
	await sellAndWatch(page, request, shopId);

	if (TAKE_THE_WHEEL) {
		await say(page, 'Your turn. Press Resume in the Playwright window to finish');
		await page.pause();
		return;
	}

	await showPasswordOnlyLimit(page);
	await say(page, 'End. WhatsApp and QR setup are not part of Portal yet');
	await hold(page, 3500);
});
TS

node <<'JS'
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
pkg.scripts.journey = 'playwright test -c playwright.live.config.ts journey';
fs.writeFileSync('package.json', JSON.stringify(pkg, null, '\t') + '\n');
JS

npm run check
npm run journey || {
	printf '\n######## The drive stopped. Paste everything above and below. ########\n'
	cat dev/mock-iam/server.ts vite.config.ts
	exit 1
}
