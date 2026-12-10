import { expect, test } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, 'phones have no pointer');

test('the gold cursor follows the mouse, turns into a diamond on links and a bar over typing', async ({ page }) => {
	await page.goto('/login');
	await page.waitForLoadState('networkidle');

	await page.mouse.move(10, 300);
	await expect(page.locator('.gold-cursor')).toHaveCount(1);

	await page.getByRole('link', { name: 'Forgot password?' }).hover();
	await expect(page.locator('.gold-cursor .ring')).toHaveClass(/action/);

	await page.getByLabel('Mobile number').hover();
	await expect(page.locator('.gold-cursor .ring')).toHaveClass(/text/);
});

test('reduced motion keeps the system cursor', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/login');
	await page.waitForLoadState('networkidle');
	await page.mouse.move(10, 300);
	await expect(page.locator('.gold-cursor')).toHaveCount(0);
});
