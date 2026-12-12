import { expect, test, type Page } from '@playwright/test';

async function openLogin(page: Page) {
	await page.goto('/login');
	await page.waitForLoadState('networkidle');
}

async function expectSystemCursor(page: Page) {
	await expect(page.locator('.cursor')).toHaveCount(0);
	await expect(page.locator('html')).not.toHaveClass(/gold-cursor-on/);
}

test('a mouse gets the custom cursor and a touch screen keeps its own', async ({ page, isMobile }) => {
	await openLogin(page);

	if (isMobile) {
		await page.getByLabel('Mobile number').tap();
		await expectSystemCursor(page);
		return;
	}

	// Nothing changes until the mouse first moves.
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
	await openLogin(page);
	await page.mouse.move(10, 300);
	await expectSystemCursor(page);
});
