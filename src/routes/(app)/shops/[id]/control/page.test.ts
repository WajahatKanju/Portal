import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));
import Page from './+page.svelte';

const base = {
	owner: null,
	failure: null,
	shop: { id: 's1', name: 'Main Branch', status: 'active', main: true },
	tills: [] as never[],
	commands: [] as never[],
	journal: [] as never[],
	formKey: 'form-key-0001'
};

describe('control page', () => {
	it('offers the form and says nothing has been sent', () => {
		render(Page, { props: { data: base as never, form: null } });
		expect(screen.getByRole('button', { name: 'Send to tills' })).toBeTruthy();
		expect(screen.getByText('You have not sent anything yet.')).toBeTruthy();
		expect(screen.getByText(/No till has reported in yet/)).toBeTruthy();
	});

	it('shows each order with what the till did, and refusals as such', () => {
		const data = {
			...base,
			commands: [
				{ id: 'a', seq: 2, kind: 'pricing.set_base_price', important: true, issued_by: 'o', issued_at: '2026-12-16T10:00:00Z', payload: {}, outcomes: [{ installation_id: 'install-1', state: 'rejected', message: 'bad price', at: '' }] },
				{ id: 'b', seq: 1, kind: 'settings.put', important: false, issued_by: 'o', issued_at: '2026-12-16T09:00:00Z', payload: {} }
			],
			tills: [{ installation_id: 'install-1', reported_at: new Date().toISOString(), control_cursor: 2, pending_outcomes: 1 }],
			journal: [{ installation_id: 'install-1', id: 1, at: '2026-12-16T10:01:00Z', device_id: 'd', cashier_id: 'portal:o', op: 'pricing.set_base_price', ok: true }]
		};
		render(Page, { props: { data: data as never, form: null } });
		expect(screen.getByText('Till refused it: bad price')).toBeTruthy();
		expect(screen.getByText('Waiting for the tills')).toBeTruthy();
		expect(screen.getByText('install-1')).toBeTruthy();
		expect(screen.getByText('live')).toBeTruthy();
		expect(screen.getByText('portal:o')).toBeTruthy();
	});

	it('asks for the fields of the chosen kind and offers one-till targeting only for tills Platform knows', () => {
		const data = {
			...base,
			tills: [
				{ installation_id: 'install-1', platform_installation_id: '123e4567-e89b-12d3-a456-426614174000', reported_at: new Date().toISOString(), control_cursor: 0, pending_outcomes: 0 },
				{ installation_id: 'install-2', reported_at: new Date().toISOString(), control_cursor: 0, pending_outcomes: 0 }
			]
		};
		render(Page, { props: { data: data as never, form: null } });
		expect(screen.getByLabelText(/Product code/)).toBeTruthy();
		expect(screen.getByLabelText(/Price in the smallest unit/)).toBeTruthy();
		expect(screen.getByLabelText('One till')).toBeTruthy();
		expect(screen.getByLabelText('Every shop in my business')).toBeTruthy();
	});

	it('lists the answer from each till when several tills replied', () => {
		const data = {
			...base,
			commands: [{ id: 'a', seq: 3, kind: 'settings.put', important: false, issued_by: 'o', issued_at: '2026-12-16T10:00:00Z', payload: {}, outcomes: [
				{ installation_id: 'main', state: 'applied', at: '' },
				{ installation_id: 'main', delegate: 'd1', delegate_name: 'Counter 2', state: 'applied', at: '' }
			] }]
		};
		render(Page, { props: { data: data as never, form: null } });
		expect(screen.getByText('Done on 2 tills')).toBeTruthy();
		expect(screen.getByText('Counter 2 (via main): Done')).toBeTruthy();
	});

	it('confirms a sent order and shows why one was refused', () => {
		const { unmount } = render(Page, { props: { data: base as never, form: { issued: { count: 1, seq: 7, problems: 0 } } as never } });
		expect(screen.getByText('Sent as order #7.')).toBeTruthy();
		unmount();
		render(Page, { props: { data: base as never, form: { message: 'forbidden' } as never } });
		expect(screen.getByText('forbidden')).toBeTruthy();
	});
});
