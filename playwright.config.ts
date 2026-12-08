import { defineConfig, devices } from '@playwright/test';

// Own ports, so `npm run test:e2e` never collides with a dev server or dev mock you already have running.
const PORTAL = 5273;
const MOCK = 8181;
const CI = !!process.env.CI;

export default defineConfig({
	testDir: 'e2e',
	workers: 1, // all specs share one mock server; each resets it in beforeEach
	retries: CI ? 1 : 0,
	reporter: [['list'], ['html', { open: 'never' }]],
	use: { baseURL: `http://localhost:${PORTAL}`, trace: 'on-first-retry' },
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } },
		{ name: 'mobile', use: { ...devices['Pixel 5'] } } // 393px wide: exercises the 520px breakpoint
	],
	webServer: [
		{
			command: 'npx tsx dev/mock-sync/server.ts',
			url: `http://localhost:${MOCK}/healthz`,
			env: { MOCK_PORT: String(MOCK), MOCK_ALLOWED_ORIGINS: `http://localhost:${PORTAL}` },
			reuseExistingServer: !CI
		},
		{
			command: `npx vite dev --port ${PORTAL} --strictPort`,
			url: `http://localhost:${PORTAL}`,
			env: { PUBLIC_SYNC_URL: `http://localhost:${MOCK}` },
			reuseExistingServer: !CI
		}
	]
});
