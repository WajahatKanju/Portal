import { expect, test, type Page } from '@playwright/test';
import { TOTP_CODE } from '../dev/mock-iam/handler';
import { OWNER, PASSWORD } from '../e2e/auth';
import { resetMock } from '../e2e/helpers';
import { SPEED, hold, pace, say, sweep, type } from './tour-kit';

const MOCK_IAM = 'http://127.0.0.1:8282';
const TAKE_THE_WHEEL = process.env.WHEEL === '1';
const NEW_SHOPS = ['Drive Perfume House', 'Drive Book Corner', 'Drive Tea Stall'];

test.use({
	launchOptions: { slowMo: pace(120) },
	permissions: ['clipboard-read', 'clipboard-write']
});

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
});

async function signInByHand(page: Page) {
	await page.goto('/shops');
	await say(page, 'My Shops is private, so we are sent to sign in');
	await hold(page);
	await type(page.getByLabel('Mobile number'), OWNER.phone.replace('+92', '0'));
	await type(page.getByLabel('Password'), PASSWORD);
	await page.getByRole('button', { name: /^sign in$/i }).click();
	await expect(page).toHaveURL(/\/shops$/);
}

async function secureAccount(page: Page) {
	await page.goto('/create-storefront');
	await say(page, 'Before adding shops, Portal asks us to secure the account');
	await expect(page.getByRole('heading', { name: 'Secure your account first' })).toBeVisible();
	await expect(page.getByText('Adding a shop needs an account protected by an authenticator app.')).toBeVisible();

	await page.getByRole('link', { name: 'Finish account setup' }).click();
	await expect(page.getByRole('heading', { name: 'Finish securing your account' })).toBeVisible();
	await say(page, 'Set up an authenticator so shop and POS actions are protected');
	await page.getByRole('button', { name: 'Set up authenticator' }).click();
	await expect(page.getByRole('img', { name: 'Authenticator setup QR code' })).toBeVisible();
	await page.getByLabel('6-digit code').fill(TOTP_CODE);
	await page.getByRole('button', { name: 'Enable authenticator' }).click();
	await expect(page.getByText('Protected with MFA')).toBeVisible();
}

async function createShop(page: Page, name: string) {
	await page.goto('/create-storefront');
	await say(page, `Creating "${name}"`);
	await type(page.getByLabel('Shop or organisation name'), name);
	await page.getByRole('button', { name: 'Create storefront' }).click();
	await expect(page).toHaveURL(/\/shops\/[0-9a-f-]{36}$/);
}

test('drive through My Shops', async ({ page }) => {
	test.setTimeout(TAKE_THE_WHEEL ? 0 : 180_000 / Math.min(SPEED, 1));

	await signInByHand(page);
	await secureAccount(page);
	for (const name of NEW_SHOPS) await createShop(page, name);

	const nav = page.getByRole('navigation', { name: 'Main' });
	const cards = page.getByRole('article');
	await nav.getByRole('link', { name: 'My Shops' }).click();
	await expect(cards.nth(NEW_SHOPS.length)).toBeVisible();

	if (TAKE_THE_WHEEL) {
		await say(page, 'Your turn. Click anything. Press Resume in the Playwright window to finish');
		await page.pause();
		return;
	}

	await say(page, 'Your shops, arriving one after another');
	await hold(page, 1500);

	await say(page, 'The gold light follows the pointer');
	for (const index of [0, 1, 2]) await sweep(page, cards.nth(index));

	const search = page.getByLabel('Search shops');
	await say(page, 'Search narrows the list as you type');
	await type(search, 'perfume');
	await expect(cards).toHaveCount(1);
	await hold(page, 1200);
	await search.fill('');
	await type(search, 'bakery');
	await expect(cards).toHaveCount(0);
	await say(page, 'Nothing found is said plainly');
	await hold(page, 1200);
	await search.fill('');

	await say(page, 'Light theme');
	await page.getByRole('button', { name: 'Switch to light theme' }).click();
	await sweep(page, cards.nth(1));
	await hold(page);
	await say(page, 'And back to dark');
	await page.getByRole('button', { name: 'Switch to dark theme' }).click();
	await hold(page);

	await say(page, 'The whole card is clickable');
	await page.getByRole('article', { name: NEW_SHOPS[0] }).click();
	await expect(page.getByRole('heading', { name: NEW_SHOPS[0] })).toBeVisible();

	await say(page, 'Getting a claim code for the POS');
	await page.getByRole('button', { name: 'Get claim code' }).click();
	await expect(page.getByRole('button', { name: 'Get a new code' })).toBeVisible();
	await hold(page, 1200);
	await page.getByRole('button', { name: 'Copy claim code' }).click();
	await hold(page, 1200);

	await page.goto('/dashboard');
	await expect(page).toHaveURL(/\/shops$/);
	await say(page, 'The old dashboard address lands here now');
	await hold(page, 1500);

	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login$/);
	await say(page, 'Signed out. End of the drive');
	await hold(page, 2500);
});
