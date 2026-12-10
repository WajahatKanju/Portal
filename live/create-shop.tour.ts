import { expect, test, type Page } from '@playwright/test';
import { signIn } from '../e2e/auth';
import { resetMock } from '../e2e/helpers';

const MOCK_IAM = 'http://127.0.0.1:8282';
const PAUSE = 1500; // how long each result stays on screen
const KEY_DELAY = 110; // ms per keystroke

const wait = (page: Page, ms = PAUSE) => page.waitForTimeout(ms);

/** A caption at the bottom of the page, so you always know which step is running. */
async function say(page: Page, text: string) {
	console.log(`[tour] ${text}`);
	await page.evaluate((message) => {
		let el = document.getElementById('__tour_caption');
		if (!el) {
			el = document.createElement('div');
			el.id = '__tour_caption';
			el.style.cssText =
				'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;' +
				'padding:10px 20px;border-radius:999px;background:rgba(20,20,24,.92);color:#fff;' +
				'font:600 15px system-ui,sans-serif;pointer-events:none;box-shadow:0 6px 24px rgba(0,0,0,.4);';
			document.documentElement.appendChild(el);
		}
		el.textContent = message;
	}, text);
}

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await signIn(page);

	});

test('create a shop, slowly', async ({ page }) => {
	const name = page.getByLabel('Shop or organisation name');
	const submit = page.getByRole('button', { name: 'Create storefront' });
	const preview = page.getByRole('figure', { name: /storefront preview/i });

	await page.goto('/create-storefront');
	await say(page, '1/8  The create page');
	await wait(page, 2500);

	await say(page, '2/8  Submitting an empty form shows an error and focuses the field');
	await submit.click();
	await expect(page.getByText('Enter your shop name.')).toBeVisible();
	await wait(page);

	await say(page, '3/8  Typing a name: watch the live preview and the counter ring');
	await name.pressSequentially('Wajahat General Store', { delay: KEY_DELAY });
	await expect(preview).toContainText('Wajahat General Store');
	await wait(page, 2500);

	await say(page, '4/8  Switching to a custom domain');
	await page.locator('.cs-opt', { hasText: 'Custom domain' }).click();
	await expect(page.getByLabel('Your domain')).toBeVisible();
	await wait(page);

	await say(page, '5/8  A bad domain is refused before anything is sent');
	await page.getByLabel('Your domain').pressSequentially('https://nope', { delay: KEY_DELAY });
	await submit.click();
	await expect(page.getByText(/Enter a domain like/)).toBeVisible();
	await wait(page, 2000);

	await say(page, '5/8  Fixing the domain: the preview follows');
	await page.getByLabel('Your domain').fill('');
	await page.getByLabel('Your domain').pressSequentially('www.wajahat-store.com', { delay: KEY_DELAY });
	await expect(preview).toContainText('www.wajahat-store.com');
	await wait(page, 2000);

	await say(page, '6/8  Back to a subdomain');
	await page.locator('.cs-opt', { hasText: 'Subdomain' }).click();
	await expect(preview).toContainText('wajahat-general-store');
	await wait(page);

	await say(page, '7/8  Creating the shop through Platform');
	await submit.click();
	await expect(page).toHaveURL(/\/shops\/[0-9a-f-]{36}$/);
	await expect(page.getByRole('heading', { name: 'Wajahat General Store' })).toBeVisible();
	await say(page, '7/8  Created. We landed on the shop page');
	await wait(page, 3500);

	await say(page, '8/8  Creating the same shop again: the address is taken');
	await page.goto('/create-storefront');
	await name.pressSequentially('Wajahat General Store', { delay: KEY_DELAY });
	await wait(page, 800);
	await submit.click();
	await expect(page.locator('.cs-banner')).toContainText('already taken');
	await say(page, '8/8  Platform refused it, and what you typed is still there');
	await wait(page, 3500);

	await say(page, 'Done');
	await wait(page, 5000);
});
