import { expect, test } from '@playwright/test';
import { resetMock } from './helpers';
import { signIn } from './auth';

const MOCK_IAM = 'http://127.0.0.1:8282';
const RIGHT_CODE = '123456'; // the mock accepts only this

test.beforeEach(async ({ page, request }) => {
	await resetMock(request);
	await request.post(`${MOCK_IAM}/__mock/reset`);
	await signIn(page);
});

// Enrolling changes the mock owner for good. Undo it so later specs can sign in with a password.
test.afterEach(async ({ request }) => {
	await request.post(`${MOCK_IAM}/__mock/reset`);
});

test('an owner enrolls an authenticator: wrong code keeps the QR, right code enables MFA', async ({ page }) => {
	await page.goto('/account');
	await expect(page.getByText('Password only')).toBeVisible();

	await page.getByRole('button', { name: 'Set up authenticator' }).click();
	const qr = page.getByRole('img', { name: 'Authenticator setup QR code' });
	await expect(qr).toBeVisible();

	await page.getByLabel('6-digit code').fill('000000');
	await page.getByRole('button', { name: 'Enable authenticator' }).click();
	await expect(page.getByText('That code is wrong or expired.')).toBeVisible();
	await expect(qr).toBeVisible(); // the regression: the key must not vanish

	await page.getByLabel('6-digit code').fill(RIGHT_CODE);
	await page.getByRole('button', { name: 'Enable authenticator' }).click();
	await expect(page.getByText('Protected with MFA')).toBeVisible();
	await expect(qr).toHaveCount(0);
});
