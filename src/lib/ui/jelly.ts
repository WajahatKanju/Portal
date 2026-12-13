import './jelly.css';

/**
 * Svelte action: split text into letters that squash and spring back when the pointer passes over them.
 * - `intro: true` also springs the letters in, one after another, on load.
 * - Reduced motion: the text is left exactly as written.
 * - Screen readers read the original text through aria-label; the letters are hidden from them.
 */
export function jelly(node: HTMLElement, opts: { intro?: boolean } = {}) {
	node.classList.remove('jelly-hold');
	if (typeof matchMedia === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

	const label = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
	let index = 0;

	function split(text: Text) {
		const fragment = document.createDocumentFragment();
		for (const part of text.data.split(/(\s+)/)) {
			if (!part) continue;
			if (/^\s+$/.test(part)) {
				fragment.append(' ');
				continue;
			}
			const word = document.createElement('span');
			word.className = 'jw';
			word.setAttribute('aria-hidden', 'true');
			for (const char of part) {
				const letter = document.createElement('span');
				letter.className = 'jl';
				letter.textContent = char;
				if (opts.intro) {
					letter.dataset.intro = '';
					letter.style.setProperty('--k', String(index++));
				}
				word.append(letter);
			}
			fragment.append(word);
		}
		text.replaceWith(fragment);
	}

	function walk(parent: Node) {
		for (const child of Array.from(parent.childNodes)) {
			if (child.nodeType === Node.TEXT_NODE) split(child as Text);
			else if (child.nodeType === Node.ELEMENT_NODE && (child as Element).tagName !== 'BR') walk(child);
		}
	}

	walk(node);
	node.setAttribute('aria-label', label);

	function over(event: PointerEvent) {
		const letter = (event.target as Element).closest?.('.jl') as HTMLElement | null;
		if (!letter || letter.classList.contains('go')) return;
		letter.classList.add('go');
		letter.addEventListener('animationend', () => letter.classList.remove('go'), { once: true });
	}
	node.addEventListener('pointerover', over);
	return { destroy: () => node.removeEventListener('pointerover', over) };
}
