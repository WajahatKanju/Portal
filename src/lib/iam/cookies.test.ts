import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { forwardSessionCookies, SESSION_COOKIE } from './cookies';

const fake = () => {
	const set = vi.fn();
	return { cookies: { set } as unknown as Cookies, set };
};

describe('forwardSessionCookies', () => {
	it('passes on IAM\'s session cookie', () => {
		const { cookies, set } = fake();
		forwardSessionCookies([`${SESSION_COOKIE}=abc; Path=/; HttpOnly`], cookies);
		expect(set).toHaveBeenCalledWith(SESSION_COOKIE, 'abc', expect.objectContaining({ httpOnly: true }));
	});

	it('ignores every other cookie', () => {
		const { cookies, set } = fake();
		forwardSessionCookies(['tracking=1; Path=/', 'other=2'], cookies);
		expect(set).not.toHaveBeenCalled();
	});

	it('passes on the mock edge\'s cookie in dev, so enrolment works locally', () => {
		const { cookies, set } = fake();
		forwardSessionCookies(['mock-iam-session=xyz; Path=/; HttpOnly'], cookies);
		expect(set).toHaveBeenCalledWith('mock-iam-session', 'xyz', expect.anything());
	});
});
