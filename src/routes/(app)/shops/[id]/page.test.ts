import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));
import Page from './+page.svelte';

const data = {
	owner: null,
	failure: null,
	monitor: { state: 'needs_mfa' } as const,
	shop: { id: 's1', name: 'Main Branch', status: 'active', main: true },
	installations: [] as { id: string; status: string; key: string }[],
	installationsFailure: null,
	installationsAvailable: true
};

describe('shop page', () => {
	it('offers a claim code', () => {
		render(Page, { props: { data, form: null } });
		expect(screen.getByRole('button', { name: 'Get claim code' })).toBeTruthy();
	});

	it('shows the code once issued', () => {
		render(Page, { props: { data, form: { claim: { code: 'CODE-1', expiresAt: '2026-12-10T06:20:00Z' } } } });
		expect(screen.getByText('CODE-1')).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Get a new code' })).toBeTruthy();
	});

	it('shows why a code was refused', () => {
		render(Page, { props: { data, form: { message: 'forbidden' } } });
		expect(screen.getByText('forbidden')).toBeTruthy();
	});
});
