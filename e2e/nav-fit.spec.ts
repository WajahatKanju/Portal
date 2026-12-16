import { expect, test } from '@playwright/test';
import { TOTP_CODE } from '../dev/mock-iam/handler';
import { OWNER_WITH_TOTP, PASSWORD } from './auth';

const MOCK_IAM = 'http://127.0.0.1:8282';

test('the phone top bar and bottom bar fit on small phones', async ({ page, request }) => {
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await page.goto('/account');
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Mobile number').fill(OWNER_WITH_TOTP.phone.replace('+92', '0'));
	await page.getByLabel('Password').fill(PASSWORD);
	const submit = page.getByRole('button', { name: /^sign in$/i });
	await submit.click();
	await page.getByLabel('Authenticator code').fill(TOTP_CODE);
	await submit.click();
	// Signed in = the app shell is there (on phones Sign out is inside the More sheet, so it is not visible yet).
	await expect(page.locator('.shell')).toBeVisible();

	for (const width of [320, 360, 393]) {
		await page.setViewportSize({ width, height: 800 });
		for (const path of ['/reports', '/shops', '/account']) {
			await page.goto(path);
			await page.waitForLoadState('networkidle');
			const bad = await page.evaluate((limit) => {
				// The slim top bar (branch chip) and every bottom-bar item must sit inside the screen on one line.
				const items = document.querySelectorAll('.topbar .brand, .topbar .scope-chip, .tabbar a, .tabbar button');
				const problems = [...items].flatMap((el) => {
					const box = el.getBoundingClientRect();
					// Look at the words themselves (the last text node), not the icon stacked above them.
					const words = [...el.querySelectorAll('*'), el].flatMap((n) => [...n.childNodes]).filter((n) => n.nodeType === 3 && n.textContent?.trim());
					const last = words[words.length - 1];
					const range = document.createRange();
					if (last) range.selectNodeContents(last);
					const fits = box.left >= 0 && box.right <= limit + 0.5;
					const oneLine = !last || el.matches('.brand') || range.getBoundingClientRect().height < 24;
					return fits && oneLine ? [] : [`${el.textContent?.trim()} fits=${fits} oneLine=${oneLine}`];
				});
				if (items.length === 0) problems.push('no phone navigation found');
				if (document.documentElement.scrollWidth > limit) problems.push(`page scrolls sideways (${document.documentElement.scrollWidth} > ${limit})`);
				return problems;
			}, width);
			expect(bad, `${path} at ${width}px`).toEqual([]);
		}
	}
});
