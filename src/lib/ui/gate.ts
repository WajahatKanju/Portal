/**
 * Keeps a band's animations paused until the band is on screen, and pauses them again when it leaves.
 * Without this, entrance animations (bars filling, steps lighting up) all play at page load, long before
 * anyone scrolls to them, and the infinite ones keep burning battery off screen.
 *
 * Put it on the page's root element. Every `.band` inside is gated. Without JavaScript nothing is gated
 * and everything just shows.
 */
export function gate(node: HTMLElement) {
	if (typeof IntersectionObserver === 'undefined') return;
	const bands = [...node.querySelectorAll<HTMLElement>('.band')];
	const io = new IntersectionObserver(
		(entries) => {
			for (const en of entries) en.target.classList.toggle('playing', en.isIntersecting);
		},
		{ rootMargin: '0px 0px -12% 0px' }
	);
	for (const b of bands) {
		b.classList.add('gated');
		io.observe(b);
	}
	return {
		destroy() {
			io.disconnect();
			for (const b of bands) b.classList.remove('gated', 'playing');
		}
	};
}
