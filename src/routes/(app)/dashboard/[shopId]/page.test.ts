import { fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ goto: vi.fn() }));
vi.mock('$app/navigation', () => ({ goto: nav.goto }));
vi.mock('$app/state', () => ({ page: { params: { shopId: 'shop-1' } } }));
vi.mock('../../../../lib/shop/gateway', () => ({
	fetchShopStatus: vi.fn(),
	explain: (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')
}));

import { fetchShopStatus } from '../../../../lib/shop/gateway';
import { listShops, saveShop } from '../../../../lib/shop/registry';
import Page from './+page.svelte';

const fetchStatus = vi.mocked(fetchShopStatus);
const status = (linked: boolean) => ({ shop_id: 'shop-1', storefront_url: 'https://shop.portal.test', linked });
const flush = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); await tick(); };

const seedSaved = () =>
	saveShop({ shopId: 'shop-1', name: 'Corner Store', storefrontUrl: 'https://shop.portal.test', domainType: 'subdomain', addedAt: '2026-01-01T00:00:00Z' });

describe('dashboard page', () => {
	beforeEach(() => { localStorage.clear(); fetchStatus.mockReset(); nav.goto.mockReset(); });
	afterEach(() => vi.useRealTimers());

	it('shows skeletons while loading, then the waiting state with a checked-at time', async () => {
		let resolve!: (v: ReturnType<typeof status>) => void;
		fetchStatus.mockReturnValue(new Promise((r) => (resolve = r)));
		const { container } = render(Page);
		await tick();

		expect(container.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
		expect(screen.getByText('Loading shop status…')).toBeTruthy();

		resolve(status(false));
		expect(await screen.findByText('Waiting for POS')).toBeTruthy();
		expect(container.querySelectorAll('.skeleton').length).toBe(0);
		expect(screen.getByText(/Checked at \d/)).toBeTruthy();
	});

	it('shows POS linked in the badge and ticks the checklist', async () => {
		fetchStatus.mockResolvedValue(status(true));
		const { container } = render(Page);
		const badge = await screen.findByText('POS linked', { selector: '.badge' });
		expect(badge.classList.contains('ok') || badge.parentElement?.classList.contains('ok')).toBe(true);
		const items = [...container.querySelectorAll('.checklist li.done')].map((li) => li.textContent);
		expect(items).toEqual(['Storefront registered', 'Address assigned', 'POS linked']);
	});

	it('keeps the saved address visible and shows an alert when the server is unreachable', async () => {
		seedSaved();
		fetchStatus.mockRejectedValue(new Error("Can't reach the sync server"));
		const { container } = render(Page);
		expect((await screen.findByRole('alert')).textContent).toContain("Can't reach");
		expect(screen.getByText('https://shop.portal.test')).toBeTruthy();
		expect(container.querySelectorAll('.skeleton').length).toBe(0);
	});

	it('refreshes every 15 seconds', async () => {
		vi.useFakeTimers();
		fetchStatus.mockResolvedValue(status(false));
		render(Page);
		await flush();
		expect(fetchStatus).toHaveBeenCalledTimes(1);
		await flush(15_000);
		expect(fetchStatus).toHaveBeenCalledTimes(2);
	});

	it('renames inline and saves to this browser; Escape cancels', async () => {
		seedSaved();
		fetchStatus.mockResolvedValue(status(false));
		render(Page);
		await screen.findByText('Waiting for POS');

		await fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
		const input = screen.getByLabelText('Display name in this browser') as HTMLInputElement;
		expect(input.value).toBe('Corner Store');
		await fireEvent.keyDown(input, { key: 'Escape' });
		expect(screen.getByRole('heading', { name: 'Corner Store' })).toBeTruthy();

		await fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
		await fireEvent.input(screen.getByLabelText('Display name in this browser'), { target: { value: '  Main Street Shop ' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		expect(await screen.findByRole('heading', { name: 'Main Street Shop' })).toBeTruthy();
		expect(listShops()[0]).toMatchObject({ shopId: 'shop-1', name: 'Main Street Shop' });
	});

	it('asks before removing, and cancelling keeps the shop', async () => {
		seedSaved();
		fetchStatus.mockResolvedValue(status(false));
		render(Page);
		await screen.findByText('Waiting for POS');

		await fireEvent.click(screen.getByRole('button', { name: 'Remove from this browser' }));
		expect(screen.getByRole('alertdialog')).toBeTruthy();
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(screen.queryByRole('alertdialog')).toBeNull();
		expect(listShops()).toHaveLength(1);
		expect(nav.goto).not.toHaveBeenCalled();
	});

	it('removes from this browser and returns to the list', async () => {
		seedSaved();
		fetchStatus.mockResolvedValue(status(false));
		render(Page);
		await screen.findByText('Waiting for POS');

		await fireEvent.click(screen.getByRole('button', { name: 'Remove from this browser' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
		expect(listShops()).toEqual([]);
		expect(nav.goto).toHaveBeenCalledWith('/shops');
	});
});
