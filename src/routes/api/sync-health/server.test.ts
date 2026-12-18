import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from './+server';

afterEach(() => {
	vi.unstubAllGlobals();
	delete process.env.SYNC_INTERNAL_URL;
});

describe('sync health', () => {
	it('asks the sync server named at run time and says only up or down', async () => {
		process.env.SYNC_INTERNAL_URL = 'http://sync.internal:9/';
		const seen: string[] = [];
		vi.stubGlobal('fetch', async (url: string) => (seen.push(url), new Response('ok', { status: 200 })));
		const res = await GET({} as never);
		expect(await res.json()).toEqual({ healthy: true });
		expect(seen).toEqual(['http://sync.internal:9/healthz']);
		expect(res.headers.get('cache-control')).toBe('no-store');
	});

	it('says down when the server is unreachable or unwell', async () => {
		vi.stubGlobal('fetch', async () => { throw new Error('refused'); });
		expect(await (await GET({} as never)).json()).toEqual({ healthy: false });
		vi.stubGlobal('fetch', async () => new Response('no', { status: 503 }));
		expect(await (await GET({} as never)).json()).toEqual({ healthy: false });
	});
});
