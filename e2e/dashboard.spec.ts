import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { SEED_ID, resetMock, seedTestShop, setLinked } from './helpers';
import { signIn } from './auth';

const url = `/dashboard/${SEED_ID}`;

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await signIn(page);
});

test('shows the shop, waits for the POS, then flips to linked on refresh', async ({ page, request }) => {
	await seedTestShop(page, request);
	await page.goto(url);
	await expect(page.getByRole('heading', { name: 'Test Shop' })).toBeVisible();
	await expect(page.getByRole('status').filter({ hasText: 'Waiting for POS' })).toBeVisible();
	await expect(page.getByText(/Checked at \d/)).toBeVisible();
	await expect(page.locator('li.done', { hasText: 'POS linked' })).toHaveCount(0);

	await setLinked(request, true);
	await page.getByRole('button', { name: 'Refresh' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'POS linked' })).toBeVisible();
	await expect(page.locator('li.done', { hasText: 'POS linked' })).toHaveCount(1);
});

test('auto-refreshes every 15 seconds without a click', async ({ page, request }) => {
	await seedTestShop(page, request);
	await page.clock.install();
	await page.goto(url);
	await expect(page.getByRole('status').filter({ hasText: 'Waiting for POS' })).toBeVisible();

	await setLinked(request, true);
	await page.clock.fastForward(16_000);
	await expect(page.getByRole('status').filter({ hasText: 'POS linked' })).toBeVisible();
});

test('shows skeletons while the status request is pending, then real content', async ({ page, request }) => {
	await seedTestShop(page, request);
	let release!: () => void;
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/v1/shops/*', async (route) => {
		await held;
		await route.continue();
	});

	await page.goto(url);
	await expect(page.locator('.skeleton').first()).toBeVisible();

	release();
	await expect(page.getByRole('status').filter({ hasText: 'Waiting for POS' })).toBeVisible();
	await expect(page.locator('.skeleton')).toHaveCount(0);
});

test('rename is inline, survives a reload, and Escape cancels', async ({ page, request }) => {
	await seedTestShop(page, request);
	await page.goto(url);

	await page.getByRole('button', { name: 'Rename' }).click();
	await page.getByLabel('Display name in this browser').fill('Discarded');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('heading', { name: 'Test Shop' })).toBeVisible();

	await page.getByRole('button', { name: 'Rename' }).click();
	await page.getByLabel('Display name in this browser').fill('Renamed Shop');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: 'Renamed Shop' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Rename' })).toBeFocused();

	await page.reload();
	await expect(page.getByRole('heading', { name: 'Renamed Shop' })).toBeVisible();
});

test('remove asks first, cancel keeps the shop, confirm returns to My Shops', async ({ page, request }) => {
	await seedTestShop(page, request);
	await page.goto(url);

	await page.getByRole('button', { name: 'Remove from this browser' }).click();
	await expect(page.getByRole('alertdialog')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await page.getByRole('button', { name: 'Cancel' }).click();
	await expect(page.getByRole('alertdialog')).toHaveCount(0);

	await page.getByRole('button', { name: 'Remove from this browser' }).click();
	await page.getByRole('button', { name: 'Remove', exact: true }).click();
	await expect(page).toHaveURL(/\/shops$/);
	await expect(page.getByRole('heading', { name: 'My shops' })).toBeVisible();
});

test('an unknown shop id shows a clear error', async ({ page }) => {
	await page.goto('/dashboard/not-a-uuid');
	await expect(page.getByRole('alert')).toContainText('no shop');
	await expect(page.locator('.skeleton')).toHaveCount(0);
});

test('fits the viewport', async ({ page, request }) => {
	await seedTestShop(page, request);
	await page.goto(url);
	await expect(page.getByRole('heading', { name: 'Test Shop' })).toBeVisible();
	const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
	expect(overflow).toBeLessThanOrEqual(0);
});

for (const theme of ['dark', 'light']) {
	test(`axe WCAG A/AA on the dashboard (${theme})`, async ({ page, request }) => {
		await seedTestShop(page, request);
		await page.addInitScript((t) => localStorage.setItem('portal.theme', t), theme);
		await page.goto(url);
		await expect(page.getByRole('status').filter({ hasText: 'Waiting for POS' })).toBeVisible();
		const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).exclude('.dev-tools').analyze();
		expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
	});
}
