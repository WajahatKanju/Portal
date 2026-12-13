/**
 * Svelte action: scroll-linked motion with one shared listener.
 * - `page: true`     sets --py (px) = scroll distance times `speed`, so a layer drifts slower than the page.
 *                    Use rising speeds from top to bottom so layers never overlap.
 * - `progress: true` sets --p from -1 to 1 as the element crosses the screen, for CSS to use.
 * Reduced motion: nothing moves.
 */
type Options = { speed?: number; page?: boolean; progress?: boolean };

const items = new Map<HTMLElement, Options>();
let frame = 0;
let bound = false;

function update() {
	frame = 0;
	const height = innerHeight;
	for (const [node, options] of items) {
		if (options.page) {
			node.style.setProperty('--py', `${(Math.min(scrollY, 1400) * (options.speed ?? 0.05)).toFixed(1)}px`);
		}
		if (options.progress) {
			const box = node.getBoundingClientRect();
			if (box.bottom < -200 || box.top > height + 200) continue;
			const mid = box.top + box.height / 2;
			const p = Math.max(-1, Math.min(1, (mid - height / 2) / (height / 2 + box.height / 2)));
			node.style.setProperty('--p', p.toFixed(3));
		}
	}
}

function schedule() {
	if (!frame) frame = requestAnimationFrame(update);
}

export function parallax(node: HTMLElement, options: Options = {}) {
	if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	items.set(node, options);
	if (!bound) {
		bound = true;
		addEventListener('scroll', schedule, { passive: true });
		addEventListener('resize', schedule, { passive: true });
	}
	schedule();
	return {
		update(next: Options) {
			items.set(node, next);
			schedule();
		},
		destroy() {
			items.delete(node);
			if (!items.size && bound) {
				bound = false;
				removeEventListener('scroll', schedule);
				removeEventListener('resize', schedule);
			}
		}
	};
}
