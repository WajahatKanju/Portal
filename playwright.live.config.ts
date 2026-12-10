import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * A visible, slow run for humans.   npm run test:live
 * Same mock servers and ports as the normal e2e run, but a real browser window and slow motion.
 */
export default defineConfig({
	testDir: 'live',
	testMatch: '**/*.tour.ts',
	workers: 1,
	retries: 0,
	timeout: 180_000,
	reporter: [['list']],
	use: {
		...base.use,
		headless: false,
		viewport: { width: 1280, height: 820 },
		launchOptions: { slowMo: 350 },
		trace: 'off'
	},
	projects: [{ name: 'live', use: { browserName: 'chromium' } }],
	webServer: base.webServer
});
