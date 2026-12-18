import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

/**
 * Served from the domain root by default. Production can build for a sub-path
 * (e.g. `PORTAL_BASE_PATH=/pos`) when the portal replaces the old owner UI on an
 * existing site before a dedicated portal hostname exists.
 */
const base = ((process.env.PORTAL_BASE_PATH ?? '').replace(/\/+$/, '') as '' | `/${string}`);
if (base && !base.startsWith('/')) throw new Error('PORTAL_BASE_PATH must start with "/" or be empty');

// Dev only. With `npm run dev` the mock edge (dev/mock-iam) stands in for IAM + Platform,
// and these paths are proxied to it so the browser still sees a single origin.
// Behind the real edge (npm run dev:real) IAM_MOCK_URL is unset and nothing is proxied.
const mockEdge = process.env.IAM_MOCK_URL;
const EDGE_PATHS = ['/pos/v1', '/v1/sign-in', '/v1/sessions', '/v1/tenants', '/v1/sync', '/__mock']; // step4: /v1/sync = monitor socket

export default defineConfig({
	envPrefix: ['VITE_', 'PUBLIC_'],
	server: mockEdge
		? { proxy: Object.fromEntries(EDGE_PATHS.map((path) => [path, { target: mockEdge, changeOrigin: false, ws: true }])) }
		: undefined,
	plugins: [
		sveltekit({
			paths: { base },
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
			// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter({ out: process.env.PORTAL_BUILD_DIR || 'build' })
		})
	]
});
