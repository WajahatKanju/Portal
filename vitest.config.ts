import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import { svelteTesting } from '@testing-library/svelte/vite';
import path from 'node:path';

export default defineConfig({
	plugins: [sveltekit(), svelteTesting()],
	test: {
		include: ['src/**/*.{test,spec}.{js,mjs,ts,tsx}', 'dev/**/*.test.ts'],
		environment: 'jsdom'
	},
	resolve: {
		alias: { '#lib': path.resolve(import.meta.dirname, './src/lib') }
	}
});
