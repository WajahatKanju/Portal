import { signIn } from './auth';
import { expect, test } from '@playwright/test';
import { SEED_ID, resetMock } from './helpers';

test.beforeEach(({ request }) => resetMock(request));

test('dev button seeds a test shop and lands on its dashboard, no manual steps', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Dev tools' }).click();
	await page.getByRole('button', { name: /Seed test shop/ }).click();
	await expect(page).toHaveURL(new RegExp(`/dashboard/${SEED_ID}$`));

	const saved = await page.evaluate(() => localStorage.getItem('portal.shops.v1'));
	expect(saved).toContain(SEED_ID);
});

test('dev button can clear everything again', async ({ page }) => {
	await signIn(page);
	await page.goto('/');
	await page.getByRole('button', { name: 'Dev tools' }).click();
	await page.getByRole('button', { name: /Seed test shop/ }).click();
	await expect(page).toHaveURL(/\/dashboard\//);

	await page.getByRole('button', { name: 'Dev tools' }).click();
	await page.getByRole('button', { name: 'Clear saved shops' }).click();
	await expect(page).toHaveURL(/\/shops$/);
	await expect(page.getByRole('heading', { name: 'My shops' })).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('portal.shops.v1'))).toBe('[]');
});
