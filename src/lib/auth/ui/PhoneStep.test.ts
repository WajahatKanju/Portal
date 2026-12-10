import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { AuthApi } from '../client';
import PhoneStep from './PhoneStep.svelte';

function fakeApi(): AuthApi {
	return {
		sendCode: vi.fn(async () => ({
			ok: true as const,
			value: { phone: '+923451234567', maskedPhone: '+92 345 ••• 4567', resendInSec: 30 }
		}))
	};
}

const field = () => screen.getByLabelText(/mobile number/i) as HTMLInputElement;
const type = (value: string) => fireEvent.input(field(), { target: { value } });

describe('PhoneStep formatting', () => {
	it('formats a Pakistani number as it is typed', async () => {
		render(PhoneStep, { api: fakeApi(), onsent: vi.fn() });
		await type('03451234567');
		expect(field().value).toBe('0345 1234567');
	});

	it('writes +92 numbers as "+92 345 1234567"', async () => {
		render(PhoneStep, { api: fakeApi(), onsent: vi.fn() });
		await type('+923451234567');
		expect(field().value).toBe('+92 345 1234567');
	});

	it('shows the detected country and a ready tick', async () => {
		render(PhoneStep, { api: fakeApi(), onsent: vi.fn() });
		await type('+923451234567');
		expect(screen.getByText(/Pakistan · \+92/)).toBeTruthy();
		expect(document.querySelector('.phone-field')?.getAttribute('data-valid')).toBe('true');
	});

	it('switches country as the code changes', async () => {
		render(PhoneStep, { api: fakeApi(), onsent: vi.fn() });
		await type('+447911123456');
		expect(field().value).toBe('+44 7911 123456');
		expect(screen.getByText(/United Kingdom · \+44/)).toBeTruthy();
	});

	it('flags a code it does not know', async () => {
		render(PhoneStep, { api: fakeApi(), onsent: vi.fn() });
		await type('+999123');
		expect(screen.getByText(/not recognised/i)).toBeTruthy();
	});

	it('sends the formatted number, which the server still normalises', async () => {
		const api = fakeApi();
		const onsent = vi.fn();
		render(PhoneStep, { api, onsent });
		await type('+923451234567');
		await fireEvent.click(screen.getByRole('button', { name: /send code/i }));
		await vi.waitFor(() => expect(onsent).toHaveBeenCalled());
		expect(api.sendCode).toHaveBeenCalledWith('+92 345 1234567');
	});
});
