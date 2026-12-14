// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ queueMessage: vi.fn(), showMessage: vi.fn() }));
vi.mock('../../../lib/iam/runtime', () => ({ getEdgeUrl: () => 'http://edge.test' }));
vi.mock('../../../lib/shop/messaging', () => ({ queueMessage: mocks.queueMessage, listSenders: vi.fn(), showMessage: mocks.showMessage }));
import { actions } from './+page.server';

const key = '3f6c1c52-8a3e-4c9e-9a53-6d2b1a0f7e11';
const send = (fields: Record<string, string>) => {
	const body = new FormData();
	for (const [name, value] of Object.entries(fields)) body.set(name, value);
	const request = new Request('http://portal.test', { method: 'POST', body });
	return actions.queue({ locals: { owner: { tenantId: 't1' } }, request } as never);
};
const good = { sender_id: 'n1', shop_id: 's1', to: '+923007654321', body_text: 'hi', idempotency_key: key, category: 'otp' };

describe('queue action', () => {
	it("sends once with the page's key and never takes the category from the browser", async () => {
		mocks.queueMessage.mockResolvedValue({ ok: true, id: 'j1', status: 'queued' });
		await send(good);
		expect(mocks.queueMessage).toHaveBeenCalledTimes(1);
		expect(mocks.queueMessage.mock.calls[0].slice(3, 6)).toEqual(['operational', 'transactional', key]);
	});

	it('refuses a send without a key', async () => {
		mocks.queueMessage.mockClear();
		expect(await send({ ...good, idempotency_key: '' })).toMatchObject({ status: 400 });
		expect(mocks.queueMessage).not.toHaveBeenCalled();
	});
});

describe('status action', () => {
	it('returns recipient, attempts, and lastError so the UI can explain failures', async () => {
		mocks.showMessage.mockResolvedValue({
			ok: true,
			status: 'failed',
			category: 'transactional',
			purpose: 'operational',
			recipient: '+923007654321',
			attempts: 1,
			lastError: 'sender not paired',
			bodyText: 'hello world',
			sender: '+923001234567',
			queuedAt: '2026-12-14T10:00:00Z',
			device: 'Phone',
			user: 'owner'
		});
		const body = new FormData();
		body.set('id', 'job-1');
		const request = new Request('http://portal.test', { method: 'POST', body });
		const res = await actions.status({ locals: { owner: { tenantId: 't1' } }, request } as never);
		expect(res).toEqual({
			checked: {
				id: 'job-1',
				status: 'failed',
				recipient: '+923007654321',
				attempts: 1,
				lastError: 'sender not paired',
				bodyText: 'hello world',
				sender: '+923001234567',
				queuedAt: '2026-12-14T10:00:00Z',
				device: 'Phone',
				user: 'owner'
			}
		});
	});
});
