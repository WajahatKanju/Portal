import { expect, test } from '@playwright/test';
import { OWNER_WITH_TOTP, signInMfa } from '../e2e/auth';
import { resetMock } from '../e2e/helpers';
import { hold, pace, say, sweep } from './tour-kit';

/**
 * A visible walk through the data layer the owner UI will be built on:
 * live orders, inventory and staff, then one write of each kind.
 *
 *   npm run test:live -- live/backend-data.tour.ts
 */

const MOCK_IAM = 'http://127.0.0.1:8282';
const SHOP = `${OWNER_WITH_TOTP.tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;

test.use({ launchOptions: { slowMo: pace(140) } });

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await signInMfa(page);
});

test('backend console: live orders, stock and staff', async ({ page }) => {
	await page.goto(`/dev/backend?shop=${SHOP}`);
	await say(page, '1/5  Live snapshot: orders, stock rows, totals and staff from the mocks');
	await expect(page.getByRole('heading', { name: 'Backend console' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Staff' })).toBeVisible();
	await hold(page, 1400);

	const firstOrder = page.locator('section').filter({ hasText: 'Orders' }).locator('li').first();
	await expect(firstOrder).toContainText('ORD-');
	await say(page, '2/5  A sale on the POS became an order with its line items');
	sweep(page, firstOrder);
	await hold(page, 1200);

	await page.getByLabel('Quantity').fill('2');
	await page.getByRole('button', { name: 'Record sale' }).click();
	await expect(page.getByRole('status').first()).toContainText('Recorded');
	await say(page, '3/5  Recorded a sale; it is in the feed and stock went down');
	await hold(page, 1500);

	const stockRow = page.locator('tr', { hasText: 'NB-A5' });
	await stockRow.locator('input[name="amount"]').fill('5');
	await stockRow.locator('button', { hasText: 'Apply' }).click();
	await expect(page.getByRole('status').first()).toContainText('NB-A5: available');
	await say(page, '4/5  Adjusted stock by +5 and the row updated');
	await hold(page, 1500);

	const staffRow = page.locator('tr', { hasText: 'Sana Iqbal' });
	await staffRow.getByRole('button', { name: 'Deactivate' }).click();
	await expect(page.getByRole('status').first()).toContainText('Sana Iqbal is now inactive');
	await say(page, '5/5  Staff changes write through the same management route');
	await hold(page, 1600);
});
