import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ url: 'http://localhost:8081' }));
vi.mock('../shop/gateway', () => ({ get SYNC_URL() { return state.url; } }));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));

import { goto } from '$app/navigation';
import { listShops } from '../shop/registry';
import DevToolsButton from './DevToolsButton.svelte';

const reply = (data: object) => Promise.resolve(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
const openPanel = () => fireEvent.click(screen.getByRole('button', { name: 'Dev tools' }));

describe('DevToolsButton', () => {
	beforeEach(() => { localStorage.clear(); state.url = 'http://localhost:8081'; vi.mocked(goto).mockReset(); });
	afterEach(() => vi.unstubAllGlobals());

	it('seeds the test shop in the mock, saves it in the browser and opens its dashboard', async () => {
		const fetchMock = vi.fn(() => reply({ shop_id: '0000-aa', name: 'Test Shop', storefront_url: 'https://test-shop.portal.test' }));
		vi.stubGlobal('fetch', fetchMock);
		render(DevToolsButton);
		await openPanel();
		await fireEvent.click(screen.getByRole('button', { name: /Seed test shop/ }));

		await vi.waitFor(() => expect(goto).toHaveBeenCalledWith('/dashboard/0000-aa'));
		expect(fetchMock).toHaveBeenCalledWith('http://localhost:8081/__mock/seed', expect.objectContaining({ method: 'POST' }));
		expect(listShops()).toEqual([expect.objectContaining({ shopId: '0000-aa', name: 'Test Shop' })]);
	});

	it('toggles the simulated sync outage', async () => {
		const fetchMock = vi.fn(() => reply({ up: false }));
		vi.stubGlobal('fetch', fetchMock);
		render(DevToolsButton);
		await openPanel();
		await fireEvent.click(screen.getByRole('button', { name: 'Simulate sync server down' }));
		expect(await screen.findByRole('button', { name: 'Bring sync server back' })).toBeTruthy();
		expect(JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)).toEqual({ up: false });
	});

	it('explains how to start the mock when it is unreachable', async () => {
		vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
		render(DevToolsButton);
		await openPanel();
		await fireEvent.click(screen.getByRole('button', { name: /Seed test shop/ }));
		expect((await screen.findByText(/npm run dev:mock/))).toBeTruthy();
		expect(listShops()).toEqual([]);
	});

	it('refuses mock actions when the sync URL is a real server', async () => {
		state.url = 'http://212.85.25.112:8081';
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		render(DevToolsButton);
		await openPanel();
		expect((screen.getByRole('button', { name: /Seed test shop/ }) as HTMLButtonElement).disabled).toBe(true);
		expect(screen.getByText(/never lands there/)).toBeTruthy();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('clears saved shops', async () => {
		localStorage.setItem('portal.shops.v1', JSON.stringify([{ shopId: 'a', name: 'A', storefrontUrl: null, domainType: null, addedAt: '' }]));
		render(DevToolsButton);
		await openPanel();
		await fireEvent.click(screen.getByRole('button', { name: 'Clear saved shops' }));
		expect(listShops()).toEqual([]);
	});
});
