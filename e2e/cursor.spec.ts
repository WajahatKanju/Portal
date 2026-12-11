import { expect, test } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, 'phones have no pointer');

test('the cursor replaces the system pointer after the first move, grows on links, becomes a caret over typing', async ({ page }) => {
	await page.goto('/login');
	await page.waitForLoadState('networkidle');

	await expect(page.locator('html')).not.toHaveClass(/gold-cursor-on/);
	await page.mouse.move(10, 300);
	await expect(page.locator('.cursor')).toHaveCount(1);
	await expect(page.locator('html')).toHaveClass(/gold-cursor-on/);

	await page.getByRole('link', { name: 'Forgot password?' }).hover();
	await expect(page.locator('.cursor')).toHaveClass(/action/);

	await page.getByLabel('Mobile number').hover();
	await expect(page.locator('.cursor')).toHaveClass(/text/);
});

test('reduced motion keeps the system cursor', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/login');
	await page.waitForLoadState('networkidle');
	await page.mouse.move(10, 300);
	await expect(page.locator('.cursor')).toHaveCount(0);
	await expect(page.locator('html')).not.toHaveClass(/gold-cursor-on/);
});
