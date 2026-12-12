// Screenshots of the style guide (and public pages) in dark/light, desktop/mobile.
// Usage: npm run dev:mock   (in one terminal)
//        BASE=http://localhost:5173 npm run shots
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.env.BASE ?? 'http://localhost:5173';
const paths = { styleguide: '/dev/styleguide', home: '/', login: '/login' };
const sizes = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();
for (const theme of ['dark', 'light']) {
	for (const [sizeName, viewport] of Object.entries(sizes)) {
		const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
		await context.addInitScript((t) => localStorage.setItem('portal.theme', t), theme);
		const page = await context.newPage();
		for (const [name, path] of Object.entries(paths)) {
			await page.goto(base + path, { waitUntil: 'networkidle' });
			await page.screenshot({ path: `shots/${name}-${sizeName}-${theme}.png`, fullPage: true });
			console.log('shot', `${name}-${sizeName}-${theme}`);
		}
		await context.close();
	}
}
await browser.close();
