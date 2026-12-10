import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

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
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
			// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter()
		})
	]
});
