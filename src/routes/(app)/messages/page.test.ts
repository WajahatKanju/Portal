import { render, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));
import Page from './+page.svelte';

const sender = (scopeId: string) => ({ id: 'n1', scope: 'business', scopeId, phone: '+923001234567', provider: 'whatsapp_linked', status: 'connected' });
const shops = [{ id: 's1', name: 'Main' }, { id: 's2', name: 'Branch' }];
const data = (scopeId: string) => ({ owner: null, senders: [sender(scopeId)], shops, failure: null, sendKey: 'key' });
const offered = () => within(screen.getByLabelText('Shop')).getAllByRole('option').map((o) => (o as HTMLOptionElement).value);

describe('messages page', () => {
	it('offers real shops for a business number, never the business id', () => {
		render(Page, { props: { data: data('tenant-1'), form: null } });
		expect(offered()).toEqual(['s1', 's2']);
	});

	it("limits a shop's number to that shop", () => {
		render(Page, { props: { data: data('s2'), form: null } });
		expect(offered()).toEqual(['s2']);
	});
});

describe('message status', () => {
	it('says an unclear send is not confirmed', async () => {
		localStorage.setItem('portal_message_ids', '["a"]');
		render(Page, { props: { data: data('tenant-1'), form: { checked: { id: 'a', status: 'reconcile', recipient: '+923001234567', attempts: 1, lastError: null } } } });
		expect(await screen.findByText('Not confirmed')).toBeTruthy();
		localStorage.clear();
	});

	it('shows the failure reason, recipient, and pairing link when sender is not paired', async () => {
		localStorage.setItem('portal_message_ids', '["job-1"]');
		render(Page, {
			props: {
				data: data('tenant-1'),
				form: {
					checked: {
						id: 'job-1',
						status: 'failed',
						recipient: '+923007654321',
						attempts: 1,
						lastError: 'sender not paired'
					}
				}
			}
		});
		expect(await screen.findByText('Failed')).toBeTruthy();
		expect(screen.getByText('+923007654321')).toBeTruthy();
		expect(screen.getByText(/sender not paired/)).toBeTruthy();
		expect(screen.getByText('Pair your WhatsApp number in Account')).toBeTruthy();
		localStorage.clear();
	});
});
