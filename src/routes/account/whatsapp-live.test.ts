import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Page from './+page.svelte';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));
vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));

afterEach(() => {
	vi.unstubAllGlobals();
	document.body.innerHTML = '';
});

describe('WhatsApp removed while the page is open', () => {
	it('switches to the reconnect prompt without a reload', async () => {
		vi.stubGlobal('fetch', async () => Response.json({ needs_relink: true, pairing_available: true }));
		const whatsapp = { configured: true, enabled: true, linkedDevice: true, pairingAvailable: true, needsRelink: false };
		const page = mount(Page, {
			target: document.body,
			props: { data: { tenantId: 't1', mfa: true, mainShopId: '', whatsapp } as never, form: null }
		});
		flushSync();
		expect(document.body.textContent).toContain('Connected');

		window.dispatchEvent(new Event('focus'));
		await vi.waitFor(() => {
			flushSync();
			expect(document.body.textContent).toContain('removed this device');
			expect(document.body.textContent).toContain('Tick both boxes');
		});

		unmount(page);
	});
});
