import type { Permission } from '../access';
import type { Owner } from '../auth/types';
import { createPlatformClient } from './platform';

/** What the nav shows about the signed-in owner. Anything else about them stays on the server. */
export interface NavOwner {
	/** The business name, or null when Platform could not be asked. */
	name: string | null;
	/** Only for choosing what to show. The server still checks every page. */
	granted?: Permission[];
	/** The business's branches (Platform calls them shops), main branch first. Empty when Platform could not be asked. */
	branches: Branch[];
}

export interface Branch {
	id: string;
	name: string;
	main: boolean;
	status: string;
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
	const branches: Branch[] =
		result.ok && result.value
			? [...result.value.shops]
					.sort((a, b) => Number(b.main) - Number(a.main) || a.name.localeCompare(b.name))
					.map((s) => ({ id: s.id, name: s.name, main: s.main, status: s.status }))
			: [];
	return { name: name || null, branches };
}
