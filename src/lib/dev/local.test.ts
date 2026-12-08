import { describe, expect, it } from 'vitest';
import { isLocalHost, isLocalUrl } from './local';

describe('local guard', () => {
	it.each(['localhost', '127.0.0.1', '[::1]'])('treats %s as local', (h) => expect(isLocalHost(h)).toBe(true));
	it.each(['portal.wajahatkanju.com', '212.85.25.112', 'localhost.evil.com', ''])('rejects %s', (h) => expect(isLocalHost(h)).toBe(false));
	it('checks URLs, including look-alikes and garbage', () => {
		expect(isLocalUrl('http://localhost:8081')).toBe(true);
		expect(isLocalUrl('http://212.85.25.112:8081')).toBe(false);
		expect(isLocalUrl('http://localhost@evil.com')).toBe(false);
		expect(isLocalUrl('not a url')).toBe(false);
	});
});
