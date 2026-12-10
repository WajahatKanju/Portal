import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { IamClient, IamResult, SignedIn } from '../client';
import PasswordStep from './PasswordStep.svelte';

const signedIn: IamResult<SignedIn> = { ok: true, value: { stepUpRequired: false, assurance: 'password' } };
const failure = (code: 'invalid_credentials' | 'authenticator_required' | 'rate_limited' | 'unavailable', message: string) =>
	({ ok: false, failure: { code, message } }) as const;

function fakeIam(signIn: IamClient['signIn']): IamClient {
	return {
		tenantByPhone: vi.fn(),
		signIn,
		session: vi.fn(),
		logout: vi.fn()
	};
}

function mount(iam: IamClient, extra: { onsignedin?: () => void; onchange?: () => void } = {}) {
	render(PasswordStep, {
		iam,
		phone: '+923001234567',
		tenantId: 't-1',
		onsignedin: extra.onsignedin ?? vi.fn(),
		onchange: extra.onchange ?? vi.fn()
	});
}

const passwordField = () => screen.getByLabelText('Password') as HTMLInputElement;
const submit = () => fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

describe('PasswordStep', () => {
	it('shows who is signing in, masked', () => {
		mount(fakeIam(vi.fn()));
		expect(screen.getByText(/\+92 300 ••• 4567/)).toBeTruthy();
	});

	it('signs in with the tenant, phone and password', async () => {
		const signIn = vi.fn<IamClient['signIn']>(async () => signedIn);
		const onsignedin = vi.fn();
		mount(fakeIam(signIn), { onsignedin });
		await fireEvent.input(passwordField(), { target: { value: 'correct-horse' } });
		await submit();
		await vi.waitFor(() => expect(onsignedin).toHaveBeenCalled());
		expect(signIn).toHaveBeenCalledWith(
			expect.objectContaining({ tenantId: 't-1', phone: '+923001234567', password: 'correct-horse' })
		);
		expect(signIn.mock.calls[0][0].totpCode).toBeUndefined();
	});

	it('asks for a password before calling IAM', async () => {
		const signIn = vi.fn(async () => signedIn);
		mount(fakeIam(signIn));
		await submit();
		expect((await screen.findByRole('alert')).textContent).toMatch(/enter your password/i);
		expect(signIn).not.toHaveBeenCalled();
	});

	it('shows a wrong-password message and clears the field', async () => {
		const signIn = vi.fn(async () => failure('invalid_credentials', 'Wrong phone number or password.'));
		mount(fakeIam(signIn));
		await fireEvent.input(passwordField(), { target: { value: 'nope' } });
		await submit();
		expect((await screen.findByRole('alert')).textContent).toContain('Wrong phone number or password.');
		expect(passwordField().value).toBe('');
	});

	it('reveals the authenticator field when IAM asks, then sends the code', async () => {
		const signIn = vi
			.fn<IamClient['signIn']>()
			.mockResolvedValueOnce(failure('authenticator_required', 'Enter the 6-digit code from your authenticator app.'))
			.mockResolvedValueOnce(signedIn);
		const onsignedin = vi.fn();
		mount(fakeIam(signIn), { onsignedin });

		await fireEvent.input(passwordField(), { target: { value: 'correct-horse' } });
		await submit();
		const totp = (await screen.findByLabelText('Authenticator code')) as HTMLInputElement;

		await fireEvent.input(totp, { target: { value: '12a3 456' } });
		expect(totp.value).toBe('123456');
		await submit();

		await vi.waitFor(() => expect(onsignedin).toHaveBeenCalled());
		expect(signIn).toHaveBeenLastCalledWith(expect.objectContaining({ password: 'correct-horse', totpCode: '123456' }));
	});

	it('rejects a short authenticator code without calling IAM again', async () => {
		const signIn = vi.fn<IamClient['signIn']>().mockResolvedValueOnce(failure('authenticator_required', 'code please'));
		mount(fakeIam(signIn));
		await fireEvent.input(passwordField(), { target: { value: 'pw' } });
		await submit();
		const totp = await screen.findByLabelText('Authenticator code');
		await fireEvent.input(totp, { target: { value: '123' } });
		await submit();
		expect((await screen.findByRole('alert')).textContent).toMatch(/6-digit/);
		expect(signIn).toHaveBeenCalledTimes(1);
	});

	it('does not sign in when IAM wants an extra step, and says where to finish it', async () => {
		const onsignedin = vi.fn();
		const signIn = vi.fn(async () => ({ ok: true, value: { stepUpRequired: true, assurance: 'password' } }) as const);
		mount(fakeIam(signIn), { onsignedin });
		await fireEvent.input(passwordField(), { target: { value: 'pw' } });
		await submit();
		const alert = await screen.findByRole('alert');
		expect(alert.textContent).toMatch(/extra security step/i);
		expect(alert.querySelector('a')?.getAttribute('href')).toBe('/pos');
		expect(onsignedin).not.toHaveBeenCalled();
	});

	it('shows service problems as they are', async () => {
		mount(fakeIam(vi.fn(async () => failure('unavailable', 'Sign-in is temporarily unavailable.'))));
		await fireEvent.input(passwordField(), { target: { value: 'pw' } });
		await submit();
		expect((await screen.findByRole('alert')).textContent).toContain('temporarily unavailable');
	});

	it('toggles password visibility', async () => {
		mount(fakeIam(vi.fn()));
		expect(passwordField().type).toBe('password');
		await fireEvent.click(screen.getByRole('button', { name: 'Show' }));
		expect(passwordField().type).toBe('text');
		await fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
		expect(passwordField().type).toBe('password');
	});

	it('lets the owner change the number', async () => {
		const onchange = vi.fn();
		mount(fakeIam(vi.fn()), { onchange });
		await fireEvent.click(screen.getByRole('button', { name: /change number/i }));
		expect(onchange).toHaveBeenCalled();
	});

	it('links to password recovery on the owner page', () => {
		mount(fakeIam(vi.fn()));
		expect(screen.getByRole('link', { name: /forgot password/i }).getAttribute('href')).toBe('/pos');
	});
});
