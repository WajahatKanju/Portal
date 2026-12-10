import { expect, test, type Page } from '@playwright/test';
import { resetMock } from './helpers';
import { signIn } from './auth';

const MOCK_IAM = 'http://127.0.0.1:8282';

// Shops are now created in Platform (the mock edge), so both mocks are reset and the session comes after.
test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await signIn(page);
});

const fillName = (page: Page, name: string) => page.getByLabel('Shop or organisation name').fill(name);
const submit = (page: Page) => page.getByRole('button', { name: 'Create storefront' }).click();

test('creates a shop through Platform and lands on its page', async ({ page }) => {
	await page.goto('/create-storefront');
	await fillName(page, 'My Test Shop');
	await submit(page);

	await expect(page).toHaveURL(/\/shops\/[0-9a-f-]{36}$/);
	await expect(page.getByRole('heading', { name: 'My Test Shop' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Get claim code' })).toBeVisible();
});

test('the live preview follows what is typed', async ({ page }) => {
	await page.goto('/create-storefront');
	await fillName(page, 'Corner Shop');
	const preview = page.getByRole('figure', { name: /storefront preview/i });
	await expect(preview).toContainText('Corner Shop');
	await expect(preview).toContainText('corner-shop');

	await page.getByLabel('Custom domain').check();
	await page.getByLabel('Your domain').fill('www.corner.com');
	await expect(preview).toContainText('www.corner.com');
});

test('validates before calling the server and focuses the first problem', async ({ page }) => {
	await page.goto('/create-storefront');
	await submit(page);
	await expect(page.getByText('Enter your shop name.')).toBeVisible();
	await expect(page.getByLabel('Shop or organisation name')).toBeFocused();
});

test('custom domain is validated, then created', async ({ page }) => {
	await page.goto('/create-storefront');
	await fillName(page, 'Domain Shop');
	await page.getByLabel('Custom domain').check();
	await page.getByLabel('Your domain').fill('https://nope');
	await submit(page);
	await expect(page.getByText(/Enter a domain like/)).toBeVisible();

	await page.getByLabel('Your domain').fill('www.domainshop.com');
	await submit(page);
	await expect(page).toHaveURL(/\/shops\/[0-9a-f-]{36}$/);
	await expect(page.getByRole('heading', { name: 'Domain Shop' })).toBeVisible();
});

test('a taken address shows Platform\'s answer in an alert and keeps what was typed', async ({ page }) => {
	await page.goto('/create-storefront');
	await fillName(page, 'Dup Shop');
	await submit(page);
	await expect(page).toHaveURL(/\/shops\/[0-9a-f-]{36}$/);

	await page.goto('/create-storefront');
	await fillName(page, 'Dup Shop');
	await submit(page);
	await expect(page.getByRole('alert')).toContainText('already taken');
	await expect(page).toHaveURL(/\/create-storefront/);
	await expect(page.getByLabel('Shop or organisation name')).toHaveValue('Dup Shop');
});
