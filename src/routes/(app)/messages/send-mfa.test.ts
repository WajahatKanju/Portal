import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

const { queueMessage } = vi.hoisted(() => ({ queueMessage: vi.fn() }));
vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));
vi.mock('../../../lib/iam/runtime', () => ({ getEdgeUrl: () => 'http://edge.test' }));
vi.mock('../../../lib/shop/list', () => ({ loadShopList: vi.fn() }));
vi.mock('../../../lib/shop/messaging', () => ({
	listSenders: vi.fn(),
	showMessage: vi.fn(),
	queueMessage
}));

import Page from './+page.svelte';
import { actions } from './+page.server';

type Failure = { status: number; data: { message: string; mfaRequired?: boolean } };

const submit = async () => {
	const body = new FormData();
	body.set('sender_id', 'n1');
	body.set('shop_id', 's1');
	body.set('to', '+923007654321');
	body.set('body_text', 'hello');
	body.set('idempotency_key', crypto.randomUUID());
	const request = new Request('http://portal.test/messages?/queue', { method: 'POST', body });
	return (await actions.queue({ locals: { owner: {} }, request } as never)) as unknown;
};

describe('send needs MFA', () => {
	it('turns the 403 into a clear "confirm with your authenticator" state', async () => {
		queueMessage.mockResolvedValueOnce({ ok: false, status: 403, message: 'mfa required to send' });
		const result = (await submit()) as Failure;
		expect(result.status).toBe(403);
		expect(result.data.mfaRequired).toBe(true);
		expect(result.data.message).toMatch(/authenticator/i);
	});

	it('leaves other refusals alone', async () => {
		queueMessage.mockResolvedValueOnce({ ok: false, status: 403, message: 'no permission to send for this shop' });
		const result = (await submit()) as Failure;
		expect(result.data.mfaRequired).toBe(false);
		expect(result.data.message).toBe('no permission to send for this shop');
	});

	it('still queues when MFA is satisfied', async () => {
		queueMessage.mockResolvedValueOnce({ ok: true, id: 'job-1', status: 'queued' });
		expect(await submit()).toEqual({ queued: { id: 'job-1', status: 'queued' } });
	});

	it('shows the authenticator message on the page', async () => {
		const sender = { id: 'n1', scope: 'business', scopeId: 't1', phone: '+923001234567', provider: 'whatsapp_linked', status: 'connected' };
		const data = { owner: null, senders: [sender], shops: [{ id: 's1', name: 'Main' }], failure: null, sendKey: 'key' };
		const form = { message: 'Confirm with your authenticator to send messages.', mfaRequired: true };
		render(Page, { props: { data, form } as never });
		expect(await screen.findByText(/authenticator/i)).toBeTruthy();
	});
});
