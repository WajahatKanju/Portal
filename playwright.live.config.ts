import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// A tour must exercise the app and mocks configured below, not whichever dev
// server happens to be open in a browser. A reused Vite server can have a
// different PUBLIC_SYNC_URL baked into it, making the page and its test mocks
// disagree about where Sync lives.
const liveWebServer = Array.isArray(base.webServer)
	? base.webServer.map((server) => ({ ...server, reuseExistingServer: false }))
	: base.webServer
		? { ...base.webServer, reuseExistingServer: false }
		: undefined;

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
		// Visible by default. HEADLESS=1 runs the same tour on a machine without a display.
		headless: process.env.HEADLESS === '1',
		viewport: { width: 1280, height: 820 },
		launchOptions: { slowMo: 350 },
		trace: 'off'
	},
	projects: [{ name: 'live', use: { browserName: 'chromium' } }],
	webServer: liveWebServer
});
