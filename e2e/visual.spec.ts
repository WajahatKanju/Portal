import { expect, test } from '@playwright/test';
import { signIn } from './auth';
import { resetMock } from './helpers';

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await signIn(page);
});

for (const theme of ['dark', 'light']) {
	test(`My Shops looks right (${theme})`, async ({ page }) => {
		await page.addInitScript((t) => localStorage.setItem('portal.theme', t), theme);
		await page.goto('/shops');
		if (theme === 'light') await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		const card = page.getByRole('article').first();
		await expect(card).toBeVisible();
		await expect(page).toHaveScreenshot(`shops-${theme}.png`, {
			fullPage: true,
			mask: [page.locator('.dev-tools')]
		});
		await card.hover();
		await expect(card).toHaveScreenshot(`shop-card-hover-${theme}.png`);
	});
}
