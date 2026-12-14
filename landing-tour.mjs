// Watch the page scroll itself. Start `npm run dev` first. Usage: node landing-tour.mjs [url]
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173/';
const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: null });
await page.goto(url);
const height = await page.evaluate(() => document.body.scrollHeight);
for (let y = 0; y < height; y += 120) {
	await page.mouse.wheel(0, 120);
	await page.waitForTimeout(120);
}
await page.waitForTimeout(5000);
await browser.close();
