import { defineConfig, devices } from '@playwright/test';

// Own ports, so `npm run test:e2e` never collides with a dev server or dev mock you already have running.
const PORTAL = 5273;
const MOCK = 8181; // mock sync
const MOCK_IAM = 8282; // mock IAM + Platform edge
const CI = !!process.env.CI;

export default defineConfig({
	testDir: 'e2e',
	workers: 1, // all specs share the mock servers; each resets them in beforeEach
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
			command: 'npx tsx dev/mock-iam/server.ts',
			url: `http://127.0.0.1:${MOCK_IAM}/pos/v1/tenant-by-phone?phone=%2B923001234567`,
			env: { MOCK_IAM_PORT: String(MOCK_IAM), MOCK_HISTORY: '0' }, // e2e specs assert the small fixed demo data
			reuseExistingServer: !CI
		},
		{
			command: `npx vite dev --port ${PORTAL} --strictPort --bypass-lock`,
			url: `http://localhost:${PORTAL}`,
			env: {
				PUBLIC_SYNC_URL: `http://localhost:${MOCK}`,
				// Same wiring as `npm run dev`: the browser sees one origin, the server reaches the mock edge.
				IAM_MOCK_URL: `http://127.0.0.1:${MOCK_IAM}`,
				EDGE_URL: `http://127.0.0.1:${MOCK_IAM}`
			},
			reuseExistingServer: !CI
		}
	]
});
