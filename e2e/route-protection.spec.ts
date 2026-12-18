import { expect, test, type Page } from '@playwright/test';
import { OWNER, OWNER_WITH_TOTP, PASSWORD, signIn } from './auth';

const TOTP = '123456';

// Owner phones as a person would type them.
const typed = (phone: string) => phone.replace('+92', '0').replace(/^(\d{4})(\d+)$/, '$1 $2');

const signInButton = (page: Page) => page.getByRole('button', { name: /^sign in$/i });

/** Phone and password share one screen. */
async function submitCredentials(page: Page, phone: string, password: string = PASSWORD) {
	await page.getByLabel('Mobile number').fill(typed(phone));
	await page.getByLabel('Password').fill(password);
	await signInButton(page).click();
}

test.beforeEach(({ request }) => request.post('http://127.0.0.1:8282/__mock/reset'));

test.describe('signed out', () => {
	for (const path of ['/shops', '/create-storefront']) {
		test(`${path} redirects to login and remembers the target`, async ({ page }) => {
			await page.goto(path);
			await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}$`));
			await expect(page.getByRole('heading', { name: 'Sign in to Portal' })).toBeVisible();
		});
	}

	test('the landing page stays public and the nav offers Sign in', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'My Shops' })).toHaveCount(0);
	});

	test('signing in lands on the page they asked for', async ({ page }) => {
		await page.goto('/shops');
		await submitCredentials(page, OWNER.phone);
		await expect(page).toHaveURL(/\/shops$/);
		await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
	});

	test('a wrong password is refused', async ({ page }) => {
		await page.goto('/login');
		await submitCredentials(page, OWNER.phone, 'not-the-password');
		await expect(page.getByRole('alert')).toContainText('Wrong phone number or password');
		await expect(page).toHaveURL(/\/login/);
	});

	test('an unknown number is told there is no account', async ({ page }) => {
		await page.goto('/login');
		await submitCredentials(page, '+923009999999');
		await expect(page.getByRole('alert')).toContainText('could not find an account');
	});

	test('an owner with an authenticator is asked for the code', async ({ page }) => {
		await page.goto('/login');
		await submitCredentials(page, OWNER_WITH_TOTP.phone);
		await page.getByLabel('Authenticator code').fill(TOTP);
		await signInButton(page).click();
		await expect(page).toHaveURL(/\/reports$/);
	});
});

test.describe('signed in', () => {
	test.beforeEach(({ page }) => signIn(page));

	test('the business name is shown', async ({ page, isMobile }) => {
		await page.goto('/shops');
		// Phones hide the name in the nav, so there it is read from the page itself.
		const area = isMobile ? page.getByRole('main') : page.getByRole('complementary', { name: 'Business' });
		await expect(area.getByText('Mock General Store').first()).toBeVisible();
		await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
	});

	test('/login sends a signed-in owner onward', async ({ page }) => {
		await page.goto('/login');
		await expect(page).toHaveURL(/\/reports$/);
	});

	test('signing out returns to login and locks the pages again', async ({ page }) => {
		await page.goto('/shops');
		await page.getByRole('button', { name: 'Sign out' }).click();
		await expect(page).toHaveURL(/\/login$/);
		await page.goto('/shops');
		await expect(page).toHaveURL(/\/login\?next=/);
	});
});

test('the retired dashboard address lands on My Shops', async ({ page }) => {
	await signIn(page);
	await page.goto('/dashboard');
	await expect(page).toHaveURL(/\/shops$/);
});
