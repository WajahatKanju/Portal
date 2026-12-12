import type { Permission } from '../access';
import type { Owner } from '../auth/types';
import { createPlatformClient } from './platform';

/** What the nav shows about the signed-in owner. Anything else about them stays on the server. */
export interface NavOwner {
	/** The business name, or null when Platform could not be asked. */
	name: string | null;
	/** Only for choosing what to show. The server still checks every page. */
	granted?: Permission[];
}

export async function navOwner(
	owner: Owner | null,
	cookie: string,
	edge: string,
	fetchFn?: typeof fetch
): Promise<NavOwner | null> {
	if (!owner) return null;
	const result = await createPlatformClient({ baseUrl: edge, cookie, fetchFn }).tenant(owner.tenantId);
	const name = result.ok && result.value ? result.value.displayName.trim() : '';
	return { name: name || null };
}
