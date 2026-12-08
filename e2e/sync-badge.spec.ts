import { expect, test } from '@playwright/test';
import { resetMock, setSyncUp } from './helpers';

test.beforeEach(({ request }) => resetMock(request));

test('badge goes disconnected (pulsing) when sync dies, and recovers', async ({ page, request }) => {
	await page.clock.install(); // lets us skip the 30s poll
	await page.goto('/');
	const badge = page.getByRole('status').filter({ hasText: 'Sync server' });
	await expect(badge).toHaveText(/Sync server connected/);
	await expect(badge).toHaveAttribute('title', /Last checked/);

	await setSyncUp(request, false);
	await page.clock.fastForward(31_000);
	await expect(badge).toHaveText(/Sync server disconnected/);
	await expect(badge).toHaveClass(/bad/);

	await setSyncUp(request, true);
	await page.clock.fastForward(31_000);
	await expect(badge).toHaveText(/Sync server connected/);
});
