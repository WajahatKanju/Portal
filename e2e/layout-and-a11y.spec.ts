import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { resetMock } from './helpers';
import { signIn } from './auth';

const pages = ['/', '/create-storefront', '/shops'];

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await signIn(page);
});

for (const path of pages) {
	test(`no horizontal scroll at this viewport: ${path}`, async ({ page }) => {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
		// window.innerWidth grows with overflowing content on mobile, so compare with the device.
		const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(scrollWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
	});

	for (const theme of ['dark', 'light']) {
		test(`axe WCAG A/AA: ${path} (${theme})`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await page.addInitScript((t) => localStorage.setItem('portal.theme', t), theme);
			await page.goto(path);
			await page.waitForLoadState('networkidle');
			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
				.exclude('.dev-tools') // dev-only, never shipped
				.analyze();
			expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
		});
	}
}

test('My Shops lists the business shops and passes axe', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/shops');
	await expect(page.getByRole('article').first()).toBeVisible();
	const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('.dev-tools').analyze();
	expect(results.violations).toEqual([]);
});

test('skip link is the first tab stop and moves focus to main content', async ({ page }) => {
	await page.goto('/');
	await page.keyboard.press('Tab');
	await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.locator('#main')).toBeFocused();
});

test('respects prefers-reduced-motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	const name = await page.locator('h1').evaluate((el) => getComputedStyle(el).animationName);
	expect(name).toBe('none');
});
