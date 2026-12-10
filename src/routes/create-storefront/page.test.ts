import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Capture the function the page hands to use:enhance, so the submit flow can be driven without a server.
const hook = vi.hoisted(() => ({ submit: null as null | ((input: unknown) => unknown) }));
vi.mock('$app/forms', () => ({
	enhance: (_node: HTMLFormElement, fn: (input: unknown) => unknown) => {
		hook.submit = fn;
		return { destroy() {} };
	}
}));
import Page from './+page.svelte';

const KEY = '3f6c1c52-8a3e-4c9e-9a53-6d2b1a0f7e11';
const data = { owner: null, idempotencyKey: KEY };
const mount = (form: unknown = null) => render(Page, { props: { data, form: form as never } });

const nameField = () => screen.getByLabelText(/Shop or organisation name/) as HTMLInputElement;
const keyField = () => document.querySelector<HTMLInputElement>('input[name="idempotencyKey"]')!;
const preview = () => screen.getByRole('figure', { name: /storefront preview/i });
const startSubmit = (cancel = vi.fn()) => hook.submit!({ cancel });
type After = (result: { update: () => Promise<void> }) => Promise<void>;

describe('create storefront page', () => {
	beforeEach(() => {
		hook.submit = null;
	});
	afterEach(() => vi.unstubAllGlobals());

	it('renders the form with this page view\'s idempotency key', () => {
		mount();
		expect(screen.getByRole('button', { name: 'Create storefront' })).toBeTruthy();
		expect(keyField().value).toBe(KEY);
		expect(nameField().value).toBe('');
	});

	it('updates the live preview as the owner types', async () => {
		mount();
		await fireEvent.input(nameField(), { target: { value: 'Corner Shop' } });
		expect(preview().textContent).toContain('Corner Shop');
		expect(preview().textContent).toMatch(/https:\/\/\s*corner-shop/);
		expect(screen.getByText('11/100')).toBeTruthy();
	});

	it('shows the domain field only for a custom domain, and previews the normalized host', async () => {
		mount();
		expect(screen.queryByLabelText(/Your domain/)).toBeNull();
		await fireEvent.click(screen.getByLabelText(/Custom domain/));
		const domain = await screen.findByLabelText(/Your domain/);
		await fireEvent.input(domain, { target: { value: ' WWW.Shop.com ' } });
		expect(preview().textContent).toContain('www.shop.com');
	});

	it('shows validation errors, focuses the first one and does not submit', async () => {
		mount();
		const cancel = vi.fn();
		expect(startSubmit(cancel)).toBeUndefined();
		expect(cancel).toHaveBeenCalled();
		expect(await screen.findByText('Enter your shop name.')).toBeTruthy();
		expect(nameField().getAttribute('aria-invalid')).toBe('true');
		await vi.waitFor(() => expect(document.activeElement).toBe(nameField()));
	});

	it('validates the custom domain before submitting', async () => {
		mount();
		await fireEvent.input(nameField(), { target: { value: 'A' } });
		await fireEvent.click(screen.getByLabelText(/Custom domain/));
		await fireEvent.input(await screen.findByLabelText(/Your domain/), { target: { value: 'https://bad' } });
		const cancel = vi.fn();
		startSubmit(cancel);
		expect(cancel).toHaveBeenCalled();
		expect(await screen.findByText(/Enter a domain like/)).toBeTruthy();
	});

	it('locks the button while creating and unlocks it when the server answers', async () => {
		mount();
		await fireEvent.input(nameField(), { target: { value: 'Corner Shop' } });
		const cancel = vi.fn();
		const after = startSubmit(cancel) as After;
		expect(cancel).not.toHaveBeenCalled();

		const busy = (await screen.findByRole('button', { name: 'Creating…' })) as HTMLButtonElement;
		expect(busy.disabled).toBe(true);

		await after({ update: async () => {} });
		expect(await screen.findByRole('button', { name: 'Create storefront' })).toBeTruthy();
	});

	it('keeps the key for a plain retry and rotates it once the details change', async () => {
		vi.stubGlobal('crypto', { randomUUID: () => 'rotated-key' });
		mount();
		await fireEvent.input(nameField(), { target: { value: 'Corner' } });
		expect(keyField().value).toBe(KEY); // editing before any submit keeps the key

		const after = startSubmit() as After;
		await after({ update: async () => {} });
		expect(keyField().value).toBe(KEY); // retry with the same details: same key

		await fireEvent.input(nameField(), { target: { value: 'Corner Shop' } });
		expect(keyField().value).toBe('rotated-key'); // different details: new key
	});

	it('shows the server\'s message in an alert, keeps what was typed, and clears the alert on edit', async () => {
		mount({
			message: 'That address is already taken. Try a different name or domain.',
			errors: {},
			values: { name: 'Dup', domainType: 'subdomain', customDomain: '' }
		});
		expect((await screen.findByRole('alert')).textContent).toContain('already taken');
		expect(nameField().value).toBe('Dup');

		await fireEvent.input(nameField(), { target: { value: 'Dup 2' } });
		expect(screen.queryByRole('alert')).toBeNull();
	});
});
