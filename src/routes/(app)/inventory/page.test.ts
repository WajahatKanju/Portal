import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { shops, sampleProducts } from '../../../lib/inventory/sample';
import Page from './+page.svelte';

const data = { shops, products: sampleProducts(), sample: true };

describe('my products', () => {
	it('lists products and says they are examples', () => {
		render(Page, { props: { data } });
		expect(screen.getByText('Basmati Rice 5 kg')).toBeTruthy();
		expect(screen.getByText(/These are example products/)).toBeTruthy();
	});

	it('narrows by search and can be cleared', async () => {
		render(Page, { props: { data } });
		await fireEvent.input(screen.getByLabelText('Find a product'), { target: { value: 'zzz' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Show all products' }));
		expect(screen.getByText('Basmati Rice 5 kg')).toBeTruthy();
	});

	it('uses no technical words', () => {
		const { container } = render(Page, { props: { data } });
		expect(container.textContent).not.toMatch(/\b(SKU|sync|POS|server|MFA|database)\b/i);
	});
});
