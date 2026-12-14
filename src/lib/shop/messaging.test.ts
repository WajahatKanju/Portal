import { describe, expect, it, vi } from 'vitest';
import { listSenders, queueMessage, showMessage } from './messaging';

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('messaging client (owner surface)', () => {
	it('lists senders from /v1/owner/senders and forwards the cookie', async () => {
		const fetchFn = vi.fn(async () => json([{ id: 's1', scope: 'business', scope_id: 'shop-1', phone: '+1', provider: 'manual', status: 'connected' }]));
		const result = await listSenders('sid=abc', 'http://edge/', fetchFn as unknown as typeof fetch);
		expect(result.ok).toBe(true);
		const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('http://edge/v1/owner/senders');
		expect((init.headers as Record<string, string>).Cookie).toBe('sid=abc');
	});

	it('queues to /v1/owner/messages and never sends a tenant', async () => {
		const fetchFn = vi.fn(async () => json({ id: 'j1', status: 'queued' }, 201));
		const result = await queueMessage('s1', '+15550001', 'hi', 'owner_message', 'transactional', 'key-1', 'sid=abc', 'http://edge', 'shop-1', fetchFn as unknown as typeof fetch);
		expect(result).toMatchObject({ ok: true, id: 'j1', status: 'queued' });
		const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('http://edge/v1/owner/messages');
		const sent = JSON.parse(init.body as string) as Record<string, unknown>;
		expect(sent).not.toHaveProperty('tenant_id');
		expect(sent.shop_id).toBe('shop-1');
		expect(sent.sender_id).toBe('s1');
		const headers = init.headers as Record<string, string>;
		expect(headers['Idempotency-Key']).toBe('key-1');
		expect(headers.Cookie).toBe('sid=abc');
	});

	it('shows a message under /v1/owner/messages/{id} with the id encoded', async () => {
		const fetchFn = vi.fn(async () => json({ status: 'sent', attempts: 1 }));
		await showMessage('a/b', 'sid=abc', 'http://edge', fetchFn as unknown as typeof fetch);
		const [url] = fetchFn.mock.calls[0] as unknown as [string];
		expect(url).toBe('http://edge/v1/owner/messages/a%2Fb');
	});

	it('passes a refusal through with its status and message', async () => {
		const fetchFn = vi.fn(async () => json({ error: 'shop not found' }, 404));
		const result = await queueMessage('s1', '+1', 'hi', 'p', 'c', 'k', '', 'http://edge', 'other-shop', fetchFn as unknown as typeof fetch);
		expect(result).toEqual({ ok: false, status: 404, message: 'shop not found' });
	});

	it('reports 503 when Messaging cannot be reached', async () => {
		const fetchFn = vi.fn(async () => {
			throw new Error('down');
		});
		const result = await listSenders('', 'http://edge', fetchFn as unknown as typeof fetch);
		expect(result).toMatchObject({ ok: false, status: 503 });
	});
});
