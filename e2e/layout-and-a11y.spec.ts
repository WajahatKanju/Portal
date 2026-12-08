import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { resetMock, seedTestShop } from './helpers';

const pages = ['/', '/create-storefront', '/dashboard'];

test.beforeEach(({ request }) => resetMock(request));

for (const path of pages) {
	test(`no horizontal scroll at this viewport: ${path}`, async ({ page }) => {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		expect(overflow).toBeLessThanOrEqual(0);
	});

	for (const theme of ['dark', 'light']) {
		test(`axe WCAG A/AA: ${path} (${theme})`, async ({ page }) => {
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

test('dashboard lists a seeded shop and passes axe', async ({ page, request }) => {
	await seedTestShop(page, request);
	await page.goto('/dashboard');
	await expect(page.getByText('Test Shop')).toBeVisible();
	const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('.dev-tools').analyze();
	expect(results.violations).toEqual([]);
});

test('skip link is the first tab stop and moves focus to main content', async ({ page, isMobile }) => {
	test.skip(isMobile, 'keyboard navigation is a desktop concern');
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
