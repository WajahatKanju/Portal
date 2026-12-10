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
		alias: [
			{ find: '#lib', replacement: path.resolve(import.meta.dirname, './src/lib') },
			// svelteTesting() enables the "browser" condition, which makes `ws` resolve to its
			// throwing browser stub. The mock monitor socket needs the real Node build.
			{ find: /^ws$/, replacement: path.resolve(import.meta.dirname, './node_modules/ws/wrapper.mjs') }
		]
	}
});
