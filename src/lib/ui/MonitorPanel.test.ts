import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MonitorPanel from './MonitorPanel.svelte';

class FakeWebSocket {
	static instances: FakeWebSocket[] = [];
	onopen: ((e: unknown) => void) | null = null;
	onmessage: ((e: { data: unknown }) => void) | null = null;
	onclose: ((e: { code?: number }) => void) | null = null;
	onerror: ((e: unknown) => void) | null = null;
	sent: string[] = [];
	closed = false;
	constructor(public url: string, public protocols: string[]) { FakeWebSocket.instances.push(this); }
	send(data: string) { this.sent.push(data); }
	close() { this.closed = true; }
	receive(frame: Record<string, unknown>) { this.onmessage?.({ data: JSON.stringify({ version: 1, ...frame }) }); }
}

const scope = { tenant: 't-1', shop: 's-1', stream: 'monitor' };

beforeEach(() => {
	FakeWebSocket.instances = [];
	vi.stubGlobal('WebSocket', FakeWebSocket);
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe('MonitorPanel', () => {
	it('renders nothing without monitor data', () => {
		const { container } = render(MonitorPanel, { props: {} });
		expect(container.textContent?.trim()).toBe('');
		expect(FakeWebSocket.instances).toHaveLength(0);
	});
	it('explains that the authenticator is needed, and opens no socket', () => {
		render(MonitorPanel, { props: { monitor: { state: 'needs_mfa' } } });
		expect(screen.getByRole('alert').textContent).toMatch(/authenticator/i);
		expect(FakeWebSocket.instances).toHaveLength(0);
	});
	it('shows an unavailable message', () => {
		render(MonitorPanel, { props: { monitor: { state: 'unavailable', message: 'Try later please.' } } });
		expect(screen.getByRole('alert').textContent).toContain('Try later please.');
	});
	it('connects to the shop on the page origin and shows the sales that arrive', async () => {
		render(MonitorPanel, { props: { monitor: { state: 'ok', scope } } });
		const socket = FakeWebSocket.instances[0];
		expect(socket.url).toMatch(/^wss?:\/\/.+\/v1\/sync\/monitor\/ws\?shop=s-1$/);
		socket.receive({
			type: 'snapshot', id: 'owner', scope, generation: 'g', cursor: '1/live',
			body: {
				status: 'live', stock: [],
				recent_sales: [{ order_id: 'ORD-7', currency: 'PKR', total_minor: '125000' }],
				sales_totals_minor: { PKR: '125000' }
			}
		});
		expect(await screen.findByText(/ORD-7/)).toBeTruthy();
		expect(screen.getByTestId('monitor-state').textContent).toBe('Live');
		expect(screen.getByTestId('monitor-totals').textContent).toMatch(/1,250\.00/);
	});
	it('closes the socket when the panel goes away', () => {
		const { unmount } = render(MonitorPanel, { props: { monitor: { state: 'ok', scope } } });
		unmount();
		expect(FakeWebSocket.instances[0].closed).toBe(true);
	});
});
