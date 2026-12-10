import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ShopPreviewCard from './ShopPreviewCard.svelte';

const figure = () => screen.getByRole('figure', { name: /storefront preview/i });

describe('ShopPreviewCard', () => {
	it('shows a placeholder until there is a name', () => {
		render(ShopPreviewCard, { props: { name: '  ', slug: 'your-shop', custom: false, host: '' } });
		expect(screen.getByText('Your shop name')).toBeTruthy();
		expect(figure().textContent).toContain('your-shop');
		expect(figure().textContent).toContain('Subdomain');
	});

	it('shows the name, its initials and the slug', () => {
		render(ShopPreviewCard, { props: { name: ' Corner Shop ', slug: 'corner-shop', custom: false, host: '' } });
		expect(screen.getByText('Corner Shop')).toBeTruthy();
		expect(screen.getByText('CS')).toBeTruthy();
		expect(figure().textContent).toMatch(/https:\/\/\s*corner-shop/);
	});

	it('shows the custom domain, or an example before one is typed', () => {
		const { unmount } = render(ShopPreviewCard, { props: { name: 'A', slug: 'a', custom: true, host: 'www.a.com' } });
		expect(figure().textContent).toContain('www.a.com');
		expect(figure().textContent).toContain('DNS verification');
		unmount();
		render(ShopPreviewCard, { props: { name: 'A', slug: 'a', custom: true, host: '' } });
		expect(figure().textContent).toContain('www.myshop.com');
	});
});
