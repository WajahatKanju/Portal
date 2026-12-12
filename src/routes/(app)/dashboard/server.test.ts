import { describe, expect, it } from 'vitest';
import { GET } from './+server';

describe('retired /dashboard', () => {
	it('redirects to My Shops', async () => {
		await expect(async () => GET({} as never)).rejects.toMatchObject({ status: 307, location: '/shops' });
	});
});
