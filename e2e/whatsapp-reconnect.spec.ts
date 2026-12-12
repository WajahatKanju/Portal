import { expect, test, type Page } from '@playwright/test';
import { TOTP_CODE } from '../dev/mock-iam/handler';
import { OWNER_WITH_TOTP, PASSWORD } from './auth';

const MOCK_IAM = 'http://127.0.0.1:8282';
const SHOTS = '/tmp/wa-part2-shots';

test.beforeEach(async ({ request }) => {
	await request.post(`${MOCK_IAM}/__mock/reset`);
});

async function signIn(page: Page) {
	await page.goto('/account');
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Mobile number').fill(OWNER_WITH_TOTP.phone.replace('+92', '0'));
	await page.getByLabel('Password').fill(PASSWORD);
	const submit = page.getByRole('button', { name: /^sign in$/i });
	await submit.click();
	await page.getByLabel('Authenticator code').fill(TOTP_CODE);
	await submit.click();
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

test('a removed phone turns into a reconnect prompt', async ({ page }, info) => {
	// The mock phone: the test decides what the browser hears about WhatsApp.
	let status = { configured: true, enabled: true, linked_device: true, pairing_available: true, needs_relink: false };
	await page.route(/\/v1\/tenants\/[^/]+\/whatsapp$/, (route) =>
		route.request().method() === 'GET' ? route.fulfill({ json: status }) : route.continue()
	);
	const comeBackToTab = (check: () => Promise<void>) =>
		expect(async () => {
			await page.evaluate(() => window.dispatchEvent(new Event('focus')));
			await check();
		}).toPass({ timeout: 15_000 });

	await signIn(page);
	await page.goto('/account');
	await comeBackToTab(() => expect(page.getByText('Connected', { exact: true })).toBeVisible({ timeout: 500 }));
	await page.screenshot({ path: `${SHOTS}/${info.project.name}-1-connected.png`, fullPage: true, animations: 'disabled' });

	status = { configured: false, enabled: false, linked_device: false, pairing_available: true, needs_relink: true };
	const alert = page.getByRole('alert').filter({ hasText: 'removed this device' });
	await comeBackToTab(() => expect(alert).toBeVisible({ timeout: 500 }));

	const link = page.getByRole('button', { name: 'Link WhatsApp' });
	await expect(link).toBeDisabled();
	await page.getByLabel('Customers agreed to transactional messages').check();
	await page.getByLabel('We honour opt-outs').check();
	await expect(link).toBeEnabled();

	// window.innerWidth grows with overflowing content on mobile, so compare with the device.
	const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
	expect(scrollWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
	await page.screenshot({ path: `${SHOTS}/${info.project.name}-2-reconnect.png`, fullPage: true, animations: 'disabled' });
});
