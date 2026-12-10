import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { AuthApi } from '../client';
import PhoneStep from './PhoneStep.svelte';

const api = (): AuthApi => ({ sendCode: vi.fn() });
const picker = () => screen.getByRole('combobox', { name: /country code/i }) as HTMLSelectElement;
const field = () => screen.getByLabelText(/mobile number/i) as HTMLInputElement;

describe('PhoneStep country picker', () => {
	it('starts on Pakistan and offers other countries', () => {
		render(PhoneStep, { api: api(), onsent: vi.fn() });
		expect(picker().value).toBe('PK');
		const labels = [...picker().options].map((o) => o.textContent ?? '');
		expect(labels.some((l) => l.includes('India') && l.includes('+91'))).toBe(true);
		expect(labels.some((l) => l.includes('United Kingdom') && l.includes('+44'))).toBe(true);
	});

	it('choosing a country puts its code in the field', async () => {
		render(PhoneStep, { api: api(), onsent: vi.fn() });
		await fireEvent.change(picker(), { target: { value: 'IN' } });
		expect(field().value).toBe('+91');
		expect(picker().value).toBe('IN');
	});

	it('typing continues in that country format', async () => {
		render(PhoneStep, { api: api(), onsent: vi.fn() });
		await fireEvent.change(picker(), { target: { value: 'GB' } });
		await fireEvent.input(field(), { target: { value: '+447911123456' } });
		expect(field().value).toBe('+44 7911 123456');
	});

	it('follows the number when the code is typed by hand', async () => {
		render(PhoneStep, { api: api(), onsent: vi.fn() });
		await fireEvent.input(field(), { target: { value: '+971501234567' } });
		expect(picker().value).toBe('AE');
	});

	it('tells the owner the flag is tappable', () => {
		render(PhoneStep, { api: api(), onsent: vi.fn() });
		expect(screen.getByText(/tap the flag/i)).toBeTruthy();
	});
});
