/**
 * Svelte action: fade an element up the first time it scrolls into view.
 * - Elements already on screen are left alone (no flash on load).
 * - No IntersectionObserver, or reduced motion: nothing is hidden at all.
 * - Without JavaScript the attribute is never set, so content stays visible.
 */
export function reveal(node: HTMLElement) {
	if (typeof IntersectionObserver === 'undefined') return;
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	if (node.getBoundingClientRect().top < innerHeight * 0.95) return;

	node.dataset.reveal = 'pending';
	const observer = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return;
			node.dataset.reveal = 'in';
			observer.disconnect();
		},
		{ threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
	);
	observer.observe(node);
	return { destroy: () => observer.disconnect() };
}
