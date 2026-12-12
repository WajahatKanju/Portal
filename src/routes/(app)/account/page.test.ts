import { render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

const data = {
	owner: null,
	tenantId: 't1',
	assurance: 'password',
	emailVerificationRequired: false,
	accountRecoveryEnabled: false,
	businessName: 'Store',
	mfa: false,
	whatsapp: null,
	whatsappFailure: null
};
const SECRET = 'JBSWY3DPEHPK3PXP';
const enrolment = { uri: `otpauth://totp/Portal:owner?secret=${SECRET}&issuer=Portal`, secret: SECRET };

describe('account page: authenticator enrolment', () => {
	it('offers setup before it starts, and shows no key', () => {
		render(Page, { props: { data, form: null } });
		expect(screen.getByRole('button', { name: 'Set up authenticator' })).toBeTruthy();
		expect(screen.queryByText(SECRET)).toBeNull();
	});

	it('shows a scannable QR code and the typed key once enrolment starts', () => {
		render(Page, { props: { data, form: { totp: enrolment, message: 'Scan it.' } } });
		expect(screen.getByRole('img', { name: 'Authenticator setup QR code' })).toBeTruthy();
		expect(screen.getByText(SECRET)).toBeTruthy();
	});

	it('keeps the QR code and key on screen after a wrong code', async () => {
		const view = render(Page, { props: { data, form: { totp: enrolment, message: 'Scan it.' } } });
		await view.rerender({ data, form: { totp: true, message: 'That code is wrong or expired.' } });
		await tick();
		expect(screen.getByText('That code is wrong or expired.')).toBeTruthy();
		expect(screen.getByText(SECRET)).toBeTruthy();
		expect(screen.getByRole('img', { name: 'Authenticator setup QR code' })).toBeTruthy();
	});

	it('drops the key once the authenticator is enabled', async () => {
		const view = render(Page, { props: { data, form: { totp: enrolment, message: 'Scan it.' } } });
		await view.rerender({
			data: { ...data, assurance: 'mfa', mfa: true },
			form: { upgraded: true, message: 'Authenticator enabled.' }
		});
		await tick();
		expect(screen.queryByText(SECRET)).toBeNull();
	});
});
