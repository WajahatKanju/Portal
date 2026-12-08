import { expect, test, type Page } from '@playwright/test';
import { MOCK, resetMock } from './helpers';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
test.beforeEach(({ request }) => resetMock(request));

const fillName = (page: Page, name: string) => page.getByLabel('Shop or organisation name').fill(name);
const submit = (page: Page) => page.getByRole('button', { name: 'Create storefront' }).click();

test('creates a storefront and celebrates', async ({ page }) => {
	await page.goto('/create-storefront');
	await fillName(page, 'My Test Shop');
	await submit(page);

	await expect(page.getByRole('heading', { name: 'My Test Shop is registered.' })).toBeFocused();
	await expect(page.getByText('Storefront created')).toBeVisible();
	await expect(page.getByText('https://my-test-shop.portal.test')).toBeVisible();

	await page.getByRole('link', { name: 'Manage your shop' }).click();
	await expect(page).toHaveURL(/\/dashboard\/[0-9a-f-]{36}$/);
});

test('copy button confirms and really copies', async ({ page }) => {
	await page.goto('/create-storefront');
	await fillName(page, 'Copy Shop');
	await submit(page);

	await page.getByRole('button', { name: 'Copy address' }).click();
	await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://copy-shop.portal.test');
	await expect(page.getByRole('button', { name: 'Copy address' })).toBeVisible(); // resets after ~1.8s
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
	await expect(page.getByText('https://www.domainshop.com')).toBeVisible();
});

test('shows the server\'s "address taken" answer in an alert', async ({ page, request }) => {
	await request.post(`${MOCK}/v1/shops`, { data: { name: 'Dup Shop', domain_type: 'subdomain' } });
	await page.goto('/create-storefront');
	await fillName(page, 'Dup Shop');
	await submit(page);
	await expect(page.getByRole('alert')).toContainText('already taken');
});
