import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Page from './+page.svelte';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));
vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));

const data = {
	tenantId: 't1',
	assurance: 'mfa',
	mfa: true,
	emailVerificationRequired: false,
	accountRecoveryEnabled: false,
	businessName: '',
	mainShopId: '',
	whatsapp: { configured: false, enabled: false, linkedDevice: false, pairingAvailable: true },
	whatsappFailure: null
};

let page: ReturnType<typeof mount> | undefined;

const button = (label: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);

function startLinking(fetchFn: typeof fetch) {
	vi.stubGlobal('fetch', fetchFn);
	page = mount(Page, { target: document.body, props: { data: data as never, form: null } });
	flushSync();
	document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((box) => box.click());
	flushSync();
	button('Link WhatsApp')!.click();
}

afterEach(() => {
	if (page) unmount(page);
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

describe('WhatsApp card', () => {
	it('tells the server to drop the attempt on Cancel', async () => {
		const fetchFn = vi.fn(async (_url: unknown, init?: RequestInit) =>
			init?.method === 'DELETE'
				? new Response(null, { status: 204 })
				: Response.json({ state: 'pairing' }, { status: 202 })
		);
		startLinking(fetchFn as typeof fetch);
		await vi.waitFor(() => expect(button('Cancel')).toBeDefined());

		button('Cancel')!.click();

		await vi.waitFor(() =>
			expect(fetchFn).toHaveBeenCalledWith(
				'/v1/tenants/t1/whatsapp/pairing',
				expect.objectContaining({ method: 'DELETE' })
			)
		);
	});

	it('keeps the link button after a failed request', async () => {
		startLinking(vi.fn(async () => new Response(null, { status: 500 })) as typeof fetch);

		await vi.waitFor(() => expect(document.querySelector('[role="alert"]')).not.toBeNull());

		expect(button('Link WhatsApp')).toBeDefined();
	});
});
