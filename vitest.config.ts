import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import path from 'node:path';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['src/**/*.{test,spec}.{js,mjs,ts,tsx}'],
		environment: 'jsdom',
	},
	resolve: {
		alias: {
			'#lib': path.resolve(__dirname, './src/lib'),
		},
	},
});
