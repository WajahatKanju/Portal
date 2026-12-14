/** Which of `count` equal slices a 0..1 progress is in. */
export const sliceAt = (progress: number, count: number) =>
	Math.min(count - 1, Math.floor(progress * count));

/** The sun's place on its arc: a curve from sunrise (0) to closing time (1). */
export function sunAt(t: number) {
	const curve = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;
	return { x: curve(40, 300, 560), y: curve(190, -70, 190) };
}

type Loop = { seconds: number; onProgress: (progress: number) => void };

/** Svelte action: repeats 0..1 while the element is on screen. Still for reduced motion. */
export function loopWhileVisible(node: Element, { seconds, onProgress }: Loop) {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return {};
	let frame = 0;
	let last = 0;
	let elapsed = 0;
	const tick = (now: number) => {
		elapsed = (elapsed + (last ? Math.min(0.1, (now - last) / 1000) : 0)) % seconds;
		last = now;
		onProgress(elapsed / seconds);
		frame = requestAnimationFrame(tick);
	};
	const observer = new IntersectionObserver(([entry]) => {
		cancelAnimationFrame(frame);
		last = 0;
		if (entry.isIntersecting) frame = requestAnimationFrame(tick);
	});
	observer.observe(node);
	return {
		destroy() {
			observer.disconnect();
			cancelAnimationFrame(frame);
		}
	};
}
