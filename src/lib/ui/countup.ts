/** Svelte action: count a number up from 0 the first time it is on screen. Text already holds the final value. */
export function countup(node: HTMLElement, opts: { to: number; prefix?: string; duration?: number }) {
	if (typeof IntersectionObserver === 'undefined') return;
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

	const format = (n: number) => (opts.prefix ?? '') + Math.round(n).toLocaleString('en-US');
	const duration = opts.duration ?? 1600;
	let frame = 0;
	node.textContent = format(0);

	const observer = new IntersectionObserver(([entry]) => {
		if (!entry.isIntersecting) return;
		observer.disconnect();
		const start = performance.now();
		const step = (now: number) => {
			const t = Math.min((now - start) / duration, 1);
			node.textContent = format(opts.to * (1 - Math.pow(1 - t, 3)));
			if (t < 1) frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
	});
	observer.observe(node);
	return {
		destroy() {
			observer.disconnect();
			cancelAnimationFrame(frame);
		}
	};
}
