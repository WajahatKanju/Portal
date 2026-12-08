import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as shop from '../src/lib/shop/domain.ts';

const draft = (over = {}) => ({ name: 'Shop', domainType: 'subdomain', customDomain: '', ...over });

test('a name is required and capped at 100 characters', () => {
	assert.ok(shop.validateDraft(draft({ name: '   ' })).name);
	assert.ok(shop.validateDraft(draft({ name: 'a'.repeat(101) })).name);
	assert.deepEqual(shop.validateDraft(draft({ name: 'a'.repeat(100) })), {});
});

test('a custom domain must be a bare hostname', () => {
	for (const bad of ['', 'myshop', 'https://myshop.com', 'myshop.com/x', '-a.com']) {
		assert.ok(shop.validateDraft(draft({ domainType: 'custom', customDomain: bad })).customDomain, bad);
	}
	assert.deepEqual(shop.validateDraft(draft({ domainType: 'custom', customDomain: ' WWW.MyShop.com ' })), {});
});

test('the create request carries a domain only for custom shops', () => {
	assert.deepEqual(shop.toCreateRequest(draft({ name: ' A ', customDomain: 'x.com' })), { name: 'A', domain_type: 'subdomain' });
	assert.equal(shop.toCreateRequest(draft({ domainType: 'custom', customDomain: 'X.com' })).domain, 'x.com');
});

test('remembering a shop twice keeps one copy, newest first', () => {
	const a = { shopId: 'a', name: 'A', storefrontUrl: null };
	const b = { shopId: 'b', name: 'B', storefrontUrl: null };
	const list = shop.rememberShop(shop.rememberShop([a], b), a);
	assert.deepEqual(list.map((s) => s.shopId), ['a', 'b']);
});

test('corrupt storage and unsafe links are ignored', () => {
	assert.deepEqual(shop.parseSavedShops('{oops'), []);
	assert.deepEqual(shop.parseSavedShops('[null,{"shopId":1}]'), []);
	assert.equal(shop.safeWebUrl('javascript:alert(1)'), null);
});

test('failures are explained', () => {
	assert.match(shop.describeFailure(new TypeError('x'), 'http://s'), /Can't reach/);
	assert.match(shop.describeFailure(new Error('Sync API error: 409 Conflict — taken'), ''), /already taken/);
});
