import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/shop/gateway', () => ({
	createShop: vi.fn(),
	explain: (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')
}));
import { createShop } from '../../lib/shop/gateway';
import { listShops } from '../../lib/shop/registry';
import Page from './+page.svelte';

const create = vi.mocked(createShop);
const nameInput = () => screen.getByLabelText(/Shop or organisation name/);
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Create storefront' }));

describe('create storefront page', () => {
	beforeEach(() => { localStorage.clear(); create.mockReset(); });

	it('shows validation errors, focuses the first one and does not call the server', async () => {
		render(Page);
		await submit();
		expect(await screen.findByText('Enter your shop name.')).toBeTruthy();
		expect(nameInput().getAttribute('aria-invalid')).toBe('true');
		expect(document.activeElement).toBe(nameInput());
		expect(create).not.toHaveBeenCalled();
	});

	it('creates a shop, saves it locally and shows the celebration card', async () => {
		create.mockResolvedValue({ shop_id: 'abc-123', subdomain: 'my-shop', status: 'pending_dns', storefront_url: 'https://my-shop.portal.test' });
		render(Page);
		await fireEvent.input(nameInput(), { target: { value: 'My Shop' } });
		await submit();

		expect(await screen.findByText('My Shop is registered.')).toBeTruthy();
		expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: 'My Shop', domainType: 'subdomain' }));
		expect(listShops()).toEqual([expect.objectContaining({ shopId: 'abc-123', name: 'My Shop', storefrontUrl: 'https://my-shop.portal.test' })]);
		expect(screen.getByText('https://my-shop.portal.test')).toBeTruthy();
		expect(screen.getByRole('link', { name: 'Manage your shop' }).getAttribute('href')).toBe('/dashboard/abc-123');
		expect(document.activeElement?.id).toBe('created-title');
	});

	it('shows the server failure in an alert and keeps the form', async () => {
		create.mockRejectedValue(new Error('That address is already taken. Try a different name or domain.'));
		render(Page);
		await fireEvent.input(nameInput(), { target: { value: 'Dup' } });
		await submit();
		expect((await screen.findByRole('alert')).textContent).toContain('already taken');
		expect(listShops()).toEqual([]);
		expect(nameInput()).toBeTruthy();
	});

	it('validates the custom domain field', async () => {
		render(Page);
		await fireEvent.input(nameInput(), { target: { value: 'A' } });
		await fireEvent.click(screen.getByLabelText(/Custom domain/));
		await fireEvent.input(screen.getByLabelText(/Your domain/), { target: { value: 'https://bad' } });
		await submit();
		expect(await screen.findByText(/Enter a domain like/)).toBeTruthy();
		expect(create).not.toHaveBeenCalled();
	});
});
