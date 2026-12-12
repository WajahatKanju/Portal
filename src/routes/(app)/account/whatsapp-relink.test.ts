import { flushSync, mount, unmount } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { createWhatsAppClient } from '../../../lib/iam/whatsapp';
import Page from './+page.svelte';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));
vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));

describe('WhatsApp removed from the phone', () => {
	it('is read from Platform', async () => {
		const fetchFn = async () => Response.json({ needs_relink: true });

		const result = await createWhatsAppClient({ fetchFn }).status('t1');

		expect(result.ok && result.value?.needsRelink).toBe(true);
	});

	it('asks the owner to link again', () => {
		const data = {
			tenantId: 't1',
			mfa: true,
			mainShopId: '',
			whatsapp: { configured: false, enabled: false, linkedDevice: false, pairingAvailable: true, needsRelink: true }
		};
		const page = mount(Page, { target: document.body, props: { data: data as never, form: null } });
		flushSync();

		expect(document.body.textContent).toContain('removed this device');
		expect(document.body.textContent).toContain('Link WhatsApp');

		unmount(page);
		document.body.innerHTML = '';
	});
});
