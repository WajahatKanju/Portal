import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import CopyButton from './CopyButton.svelte';

const flush = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); await tick(); };
const setClipboard = (writeText: (v: string) => Promise<void>) =>
	Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

describe('CopyButton', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('copies, confirms with a tick, then resets after 1.8s', async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		setClipboard(writeText);
		render(CopyButton, { value: 'https://a.test', label: 'Copy address' });

		const button = screen.getByRole('button', { name: 'Copy address' });
		await fireEvent.click(button);
		await flush();
		expect(writeText).toHaveBeenCalledWith('https://a.test');
		expect(button.textContent).toContain('Copied');
		expect(button.classList.contains('copied')).toBe(true);
		expect(button.querySelector('svg')).not.toBeNull();

		await flush(1800);
		expect(button.textContent).toContain('Copy address');
		expect(button.classList.contains('copied')).toBe(false);
	});

	it('tells the user to copy by hand when the clipboard is blocked', async () => {
		setClipboard(vi.fn().mockRejectedValue(new Error('denied')));
		render(CopyButton, { value: 'x' });
		const button = screen.getByRole('button');
		await fireEvent.click(button);
		await flush();
		expect(button.textContent).toContain('Select and copy');
		expect(button.classList.contains('copied')).toBe(false);
	});
});
