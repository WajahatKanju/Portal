import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import Page from './+page.svelte';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));
vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));

it('unlinks the linked number', async () => {
	const fetchFn = vi.fn(async () => new Response(null, { status: 204 }));
	vi.stubGlobal('fetch', fetchFn);
	const data = {
		tenantId: 't1',
		mfa: true,
		mainShopId: '',
		whatsapp: { configured: true, enabled: true, linkedDevice: true, pairingAvailable: true, needsRelink: false }
	};
	const page = mount(Page, { target: document.body, props: { data: data as never, form: null } });
	flushSync();

	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Unlink WhatsApp')!.click();

	await vi.waitFor(() =>
		expect(fetchFn).toHaveBeenCalledWith(
			'/v1/tenants/t1/whatsapp/pairing',
			expect.objectContaining({ method: 'DELETE' })
		)
	);
	unmount(page);
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});
