import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import { syncClient, type CreateShopRequest } from '#lib/sync-client';

const BASE = import.meta.env.PUBLIC_SYNC_URL || 'http://localhost:8081';

function mockFetch(response: any, status = 200, ok = true) {
  return vi.fn(() =>
    Promise.resolve({
      ok,
      status,
      json: () => Promise.resolve(response),
    } as Response)
  ) as unknown as typeof fetch;
}

describe('syncClient', () => {
  let originalFetch: typeof fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('createShop posts to /v1/shops and returns wrapped data', async () => {
    const created = {
      shop_id: 'shop-123',
      subdomain: 'my-shop',
      status: 'pending_dns',
      storefront_url: 'https://my-shop.portal.test',
    };
    globalThis.fetch = mockFetch({ data: created });

    const res = await syncClient.createShop({
      name: 'My Shop',
      domain_type: 'subdomain',
    });

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = (globalThis.fetch as unknown as Mock).mock.calls[0];
    expect(url).toBe(`${BASE}/v1/shops`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'My Shop',
      domain_type: 'subdomain',
      domain: undefined,
    });
    expect(res).toEqual(created);
  });

  it('createShop sends domain for custom domains', async () => {
    const created = {
      shop_id: 'shop-456',
      subdomain: null,
      status: 'pending_dns',
      storefront_url: 'https://www.myshop.com',
    };
    globalThis.fetch = mockFetch({ data: created });

    await syncClient.createShop({
      name: 'My Shop',
      domain_type: 'custom',
      domain: 'www.myshop.com',
    });

    const [, init] = (globalThis.fetch as unknown as Mock).mock.calls[0];
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'My Shop',
      domain_type: 'custom',
      domain: 'www.myshop.com',
    });
  });

  it('getShopStatus fetches /v1/shops/:id', async () => {
    const status = {
      shop_id: 'shop-123',
      storefront_url: 'https://my-shop.portal.test',
      linked: true,
    };
    globalThis.fetch = mockFetch({ data: status });

    const res = await syncClient.getShopStatus('shop-123');

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const [url] = (globalThis.fetch as unknown as Mock).mock.calls[0];
    expect(url).toBe(`${BASE}/v1/shops/shop-123`);
    expect(res.linked).toBe(true);
  });

  it('createShop throws on non-ok response', async () => {
    globalThis.fetch = mockFetch(
      { error: { message: 'that address is already taken' }, code: 'already_exists' },
      409,
      false
    );

    await expect(
      syncClient.createShop({ name: 'Dup', domain_type: 'subdomain' })
    ).rejects.toThrow('already taken');
  });

  it('getShopStatus throws on 404', async () => {
    globalThis.fetch = mockFetch(
      { error: { message: 'shop not found' }, code: 'not_found' },
      404,
      false
    );

    await expect(syncClient.getShopStatus('shop-missing')).rejects.toThrow('not found');
  });
});
