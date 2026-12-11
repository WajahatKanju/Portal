import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import QrCode from './QrCode.svelte';

const URI = 'otpauth://totp/Portal:owner?secret=JBSWY3DPEHPK3PXP&issuer=Portal';

describe('QrCode', () => {
	it('draws the value as an image with an accessible name', () => {
		render(QrCode, { value: URI, label: 'Authenticator setup QR code' });
		const img = screen.getByRole('img', { name: 'Authenticator setup QR code' });
		expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
	});

	it('draws a different image for a different value', () => {
		const first = render(QrCode, { value: URI });
		const a = first.getByRole('img').getAttribute('src');
		first.unmount();
		const second = render(QrCode, { value: URI + '2' });
		expect(second.getByRole('img').getAttribute('src')).not.toBe(a);
	});
});
