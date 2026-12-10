import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { IamClient } from '../client';
import IamLoginFlow from './IamLoginFlow.svelte';

function fakeIam(over: Partial<IamClient> = {}): IamClient {
	return {
		tenantByPhone: vi.fn(async () => ({ ok: true as const, value: { tenantId: 't-1' } })),
		signIn: vi.fn(async () => ({ ok: true as const, value: { stepUpRequired: false, assurance: 'password' } })),
		session: vi.fn(),
		logout: vi.fn(),
		...over
	};
}

const type = (label: string | RegExp, value: string) =>
	fireEvent.input(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

describe('IamLoginFlow', () => {
	it('signs in from one screen, looking the tenant up itself', async () => {
		const iam = fakeIam();
		const onsuccess = vi.fn();
		render(IamLoginFlow, { iam, onsuccess });
		await type(/mobile number/i, '0300 1234567');
		await type('Password', 'correct-horse');
		await submit();
		await vi.waitFor(() => expect(onsuccess).toHaveBeenCalled());
		expect(iam.signIn).toHaveBeenCalledWith(
			expect.objectContaining({ tenantId: 't-1', phone: '+923001234567', password: 'correct-horse' })
		);
	});

	it('asks for a password before calling IAM', async () => {
		const iam = fakeIam();
		render(IamLoginFlow, { iam, onsuccess: vi.fn() });
		await type(/mobile number/i, '0300 1234567');
		await submit();
		expect((await screen.findByRole('alert')).textContent).toMatch(/enter your password/i);
		expect(iam.tenantByPhone).not.toHaveBeenCalled();
	});

	it('shows the authenticator field only when IAM asks for it', async () => {
		const signIn = vi
			.fn<IamClient['signIn']>()
			.mockResolvedValueOnce({ ok: false, failure: { code: 'authenticator_required', message: 'code' } })
			.mockResolvedValueOnce({ ok: true, value: { stepUpRequired: false, assurance: 'mfa' } });
		const onsuccess = vi.fn();
		render(IamLoginFlow, { iam: fakeIam({ signIn }), onsuccess });
		expect(screen.queryByLabelText('Authenticator code')).toBeNull();
		await type(/mobile number/i, '0300 1234567');
		await type('Password', 'pw');
		await submit();
		await screen.findByLabelText('Authenticator code');
		await type('Authenticator code', '123456');
		await submit();
		await vi.waitFor(() => expect(onsuccess).toHaveBeenCalled());
		expect(signIn).toHaveBeenLastCalledWith(expect.objectContaining({ totpCode: '123456' }));
	});
});
