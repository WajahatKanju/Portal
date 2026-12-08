import { describe, expect, it } from 'vitest';
import {
	describeFailure, forgetShop, initials, normalizeHost, parseSavedShops, previewSlug,
	rememberShop, safeWebUrl, searchShops, toCreateRequest, validateDraft, type SavedShop
} from './domain';

const shop = (shopId: string, name = 'Shop', url: string | null = null): SavedShop => ({
	shopId, name, storefrontUrl: url, domainType: 'subdomain', addedAt: '2026-01-01T00:00:00Z'
});

describe('validateDraft', () => {
	it('accepts a plain subdomain draft', () => {
		expect(validateDraft({ name: 'My Shop', domainType: 'subdomain', customDomain: '' })).toEqual({});
	});
	it('rejects blank and over-long names, counting characters not bytes', () => {
		expect(validateDraft({ name: '   ', domainType: 'subdomain', customDomain: '' }).name).toBeTruthy();
		expect(validateDraft({ name: 'a'.repeat(101), domainType: 'subdomain', customDomain: '' }).name).toBeTruthy();
		expect(validateDraft({ name: '😀'.repeat(100), domainType: 'subdomain', customDomain: '' })).toEqual({});
	});
	it.each(['https://x.com', 'x.com/path', 'localhost', 'has space.com', ''])('rejects custom domain %j', (customDomain) => {
		expect(validateDraft({ name: 'A', domainType: 'custom', customDomain }).customDomain).toBeTruthy();
	});
	it('accepts and normalizes a custom domain', () => {
		expect(validateDraft({ name: 'A', domainType: 'custom', customDomain: ' WWW.MyShop.com ' })).toEqual({});
		expect(normalizeHost(' WWW.MyShop.com ')).toBe('www.myshop.com');
	});
	it('ignores the domain field for subdomain drafts', () => {
		expect(validateDraft({ name: 'A', domainType: 'subdomain', customDomain: 'garbage' })).toEqual({});
	});
});

describe('toCreateRequest', () => {
	it('omits domain for subdomains', () => {
		expect(toCreateRequest({ name: ' My Shop ', domainType: 'subdomain', customDomain: 'x.com' }))
			.toEqual({ name: 'My Shop', domain_type: 'subdomain' });
	});
	it('sends a normalized domain for custom', () => {
		expect(toCreateRequest({ name: 'A', domainType: 'custom', customDomain: ' WWW.A.com ' }))
			.toEqual({ name: 'A', domain_type: 'custom', domain: 'www.a.com' });
	});
});

describe('previewSlug / initials / safeWebUrl', () => {
	it('slugifies', () => {
		expect(previewSlug("Wajahat's General Store")).toBe('wajahats-general-store');
		expect(previewSlug('  --Hello__World!! ')).toBe('hello-world');
		expect(previewSlug('!!!')).toBe('your-shop');
	});
	it('builds initials', () => {
		expect(initials('wajahat kanju store')).toBe('WK');
		expect(initials('  ')).toBe('?');
		expect(initials('😀 smile')).toBe('😀S');
	});
	it('only allows http(s) links', () => {
		expect(safeWebUrl('https://a.test')).toBe('https://a.test');
		expect(safeWebUrl('javascript:alert(1)')).toBeNull();
		expect(safeWebUrl(null)).toBeNull();
	});
});

describe('shop list rules', () => {
	it('puts the newest first and never duplicates an id', () => {
		const list = rememberShop(rememberShop([], shop('a')), shop('b'));
		expect(list.map((s) => s.shopId)).toEqual(['b', 'a']);
		expect(rememberShop(list, shop('a', 'Renamed')).map((s) => s.shopId)).toEqual(['a', 'b']);
	});
	it('forgets by id', () => {
		expect(forgetShop([shop('a'), shop('b')], 'a').map((s) => s.shopId)).toEqual(['b']);
	});
	it('searches name, id and url case-insensitively', () => {
		const list = [shop('id-1', 'Alpha'), shop('id-2', 'Beta', 'https://beta.test')];
		expect(searchShops(list, 'ALP')).toHaveLength(1);
		expect(searchShops(list, 'id-2')).toHaveLength(1);
		expect(searchShops(list, 'beta.test')).toHaveLength(1);
		expect(searchShops(list, '  ')).toHaveLength(2);
	});
	it('survives corrupt storage', () => {
		expect(parseSavedShops(null)).toEqual([]);
		expect(parseSavedShops('{nope')).toEqual([]);
		expect(parseSavedShops('{"a":1}')).toEqual([]);
		expect(parseSavedShops(JSON.stringify([shop('ok'), { junk: true }]))).toHaveLength(1);
	});
});

describe('describeFailure', () => {
	const url = 'http://sync.test';
	it('explains network and CORS failures', () => {
		expect(describeFailure(new TypeError('Failed to fetch'), url)).toContain(url);
	});
	it.each([
		['Sync API error: 409 Conflict — taken', 'already taken'],
		['Sync API error: 404 Not Found — nope', 'no shop'],
		['Sync API error: 400 Bad Request — invalid JSON', 'invalid JSON']
	])('maps %s', (message, expected) => {
		expect(describeFailure(new Error(message), url)).toContain(expected);
	});
	it('falls back sensibly', () => {
		expect(describeFailure(new Error('boom'), url)).toBe('boom');
		expect(describeFailure('weird', url)).toBe('Something went wrong. Try again.');
	});
});
