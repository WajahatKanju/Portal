/** Svelte action: when `to` changes, count the text from the old number to the new one. */
export function tween(node: HTMLElement, opts: { to: number; format: (n: number) => string; ms?: number }) {
	let current = opts.to;
	let frame = 0;
	const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const show = (n: number) => (node.textContent = opts.format(n));

	function run(from: number, o: typeof opts) {
		cancelAnimationFrame(frame);
		if (reduce || typeof requestAnimationFrame === 'undefined' || from === o.to) return show(o.to);
		const start = performance.now();
		const ms = o.ms ?? 900;
		const step = (now: number) => {
			const t = Math.min((now - start) / ms, 1);
			current = from + (o.to - from) * (1 - (1 - t) ** 3);
			show(current);
			if (t < 1) frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
	}
	run(0, opts);
	return {
		update(next: typeof opts) {
			run(current, next);
		},
		destroy() {
			cancelAnimationFrame(frame);
		}
	};
}
