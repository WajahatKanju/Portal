/** Presentation helpers for human-watched runs: pacing, captions and a visible pointer. */
import type { Locator, Page } from '@playwright/test';

const requested = Number(process.env.SPEED);
export const SPEED = requested > 0 ? requested : 1;

export const pace = (ms: number) => Math.round(ms / SPEED);
export const hold = (page: Page, ms = 700) => page.waitForTimeout(pace(ms));
export const type = (field: Locator, text: string) => field.pressSequentially(text, { delay: pace(45) });

/** A caption at the bottom of the page that says what is happening. */
export async function say(page: Page, text: string) {
	console.log(`[drive] ${text}`);
	await page.evaluate((message) => {
		let caption = document.getElementById('__tour_caption');
		if (!caption) {
			caption = document.createElement('div');
			caption.id = '__tour_caption';
			caption.setAttribute('aria-hidden', 'true');
			caption.style.cssText =
				'position:fixed;left:50%;bottom:18px;translate:-50% 0;z-index:2147483647;width:max-content;max-width:90vw;' +
				'padding:11px 22px;border-radius:999px;background:rgba(16,16,20,.94);color:#fff;border:1px solid #c9a227;' +
				'font:600 15px system-ui,sans-serif;pointer-events:none;box-shadow:0 8px 30px rgba(0,0,0,.45);';
			document.documentElement.appendChild(caption);
		}
		caption.textContent = message;
		caption.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 250);
	}, text);
}

/** Glides the pointer across an element, so hover effects can be seen. */
export async function sweep(page: Page, target: Locator) {
	const box = await target.boundingBox();
	if (!box) return;
	const y = box.y + box.height / 2;
	await page.mouse.move(box.x + 20, y - 20, { steps: 12 });
	await page.mouse.move(box.x + box.width - 20, y + 20, { steps: 30 });
}
