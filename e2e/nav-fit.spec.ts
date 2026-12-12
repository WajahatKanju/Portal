import { expect, test } from '@playwright/test';
import { TOTP_CODE } from '../dev/mock-iam/handler';
import { OWNER_WITH_TOTP, PASSWORD } from './auth';

const MOCK_IAM = 'http://127.0.0.1:8282';

test('the header fits on small phones', async ({ page, request }) => {
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await page.goto('/account');
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Mobile number').fill(OWNER_WITH_TOTP.phone.replace('+92', '0'));
	await page.getByLabel('Password').fill(PASSWORD);
	const submit = page.getByRole('button', { name: /^sign in$/i });
	await submit.click();
	await page.getByLabel('Authenticator code').fill(TOTP_CODE);
	await submit.click();
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

	for (const width of [320, 360, 393]) {
		await page.setViewportSize({ width, height: 800 });
		for (const path of ['/shops', '/account']) {
			await page.goto(path);
			const bad = await page.evaluate((limit) => {
				const items = document.querySelectorAll('nav .brand, nav a.link, nav button');
				return [...items].flatMap((el) => {
					const text = document.createRange();
					text.selectNodeContents(el);
					const box = el.getBoundingClientRect();
					const fits = box.left >= 0 && box.right <= limit;
					const oneLine = text.getBoundingClientRect().height < 32;
					return fits && oneLine ? [] : [`${el.textContent?.trim()} fits=${fits} oneLine=${oneLine}`];
				});
			}, width);
			expect(bad, `${path} at ${width}px`).toEqual([]);
		}
		await page.screenshot({ path: `/tmp/wa-part2-shots/header-${test.info().project.name}-${width}.png`, animations: 'disabled' });
	}
});
