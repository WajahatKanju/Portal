import { render } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GoldCursor from './GoldCursor.svelte';

const HIDES = 'gold-cursor-on';

function moveMouse(x: number, y: number) {
	const event = new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y });
	Object.defineProperty(event, 'pointerType', { value: 'mouse' });
	document.body.dispatchEvent(event);
}

afterEach(() => {
	vi.unstubAllGlobals();
	document.documentElement.classList.remove(HIDES);
});

describe('GoldCursor', () => {
	it('does nothing on touch or reduced-motion devices', async () => {
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		const { container } = render(GoldCursor);
		await tick();
		moveMouse(10, 10);
		await tick();
		expect(container.querySelector('.cursor')).toBeNull();
		expect(document.documentElement.classList.contains(HIDES)).toBe(false);
	});

	it('keeps the system cursor until the mouse actually moves', async () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		const { container } = render(GoldCursor);
		await tick();
		expect(container.querySelector('.cursor')?.getAttribute('aria-hidden')).toBe('true');
		expect(document.documentElement.classList.contains(HIDES)).toBe(false);
	});

	it('hides the system cursor after the first move, and gives it back on teardown', async () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		const { unmount } = render(GoldCursor);
		await tick();
		moveMouse(40, 60);
		await tick();
		expect(document.documentElement.classList.contains(HIDES)).toBe(true);
		unmount();
		expect(document.documentElement.classList.contains(HIDES)).toBe(false);
	});
});
