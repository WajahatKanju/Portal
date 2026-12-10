import { describe, expect, it } from 'vitest';
import { edgeUrl } from './config';

describe('edgeUrl', () => {
	it('returns the configured edge without a trailing slash', () => {
		expect(edgeUrl({ EDGE_URL: 'http://localhost:8080/' })).toBe('http://localhost:8080');
		expect(edgeUrl({ EDGE_URL: ' https://portal.example.com ' })).toBe('https://portal.example.com');
	});
	it('refuses a missing or malformed value', () => {
		expect(() => edgeUrl({})).toThrow(/EDGE_URL is not set/);
		expect(() => edgeUrl({ EDGE_URL: 'localhost:8080' })).toThrow(/valid URL|http/);
		expect(() => edgeUrl({ EDGE_URL: 'ftp://x' })).toThrow(/http/);
	});
});
