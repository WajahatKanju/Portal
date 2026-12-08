import { render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';

vi.mock('../shop/gateway', () => ({ isSyncHealthy: vi.fn() }));
import { isSyncHealthy } from '../shop/gateway';
import SyncBadge from './SyncBadge.svelte';

const health = vi.mocked(isSyncHealthy);
const flush = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); await tick(); };

describe('SyncBadge', () => {
	beforeEach(() => { vi.useFakeTimers(); health.mockReset(); });
	afterEach(() => vi.useRealTimers());

	it('starts in a checking state', () => {
		health.mockReturnValue(new Promise(() => {}));
		render(SyncBadge);
		expect(screen.getByRole('status').textContent).toContain('Checking sync server');
	});

	it('shows connected, with a last-checked tooltip', async () => {
		health.mockResolvedValue(true);
		render(SyncBadge);
		await flush();
		const badge = screen.getByRole('status');
		expect(badge.textContent).toContain('Sync server connected');
		expect(badge.classList.contains('ok')).toBe(true);
		expect(badge.getAttribute('title')).toMatch(/^Last checked/);
	});

	it('shows disconnected (the pulsing .bad state) and recovers on the next poll', async () => {
		health.mockResolvedValue(false);
		render(SyncBadge);
		await flush();
		const badge = screen.getByRole('status');
		expect(badge.textContent).toContain('Sync server disconnected');
		expect(badge.classList.contains('bad')).toBe(true);

		health.mockResolvedValue(true);
		await flush(30_000);
		expect(badge.textContent).toContain('Sync server connected');
		expect(badge.classList.contains('bad')).toBe(false);
		expect(health).toHaveBeenCalledTimes(2);
	});

	it('stops polling when removed', async () => {
		health.mockResolvedValue(true);
		const { unmount } = render(SyncBadge);
		await flush();
		unmount();
		await flush(120_000);
		expect(health).toHaveBeenCalledTimes(1);
	});
});
