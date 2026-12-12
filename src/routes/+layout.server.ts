import { permissionsOf } from '../lib/access';
import { getEdgeUrl } from '../lib/iam/runtime';
import { navOwner, type NavOwner } from '../lib/iam/nav';
import type { LayoutServerLoad } from './$types';

/** Only what the nav needs. The tenant id and the rest stay on the server. */
export const load: LayoutServerLoad = async ({ locals, request }) => {
	const named = await navOwner(locals.owner, request.headers.get('cookie') ?? '', getEdgeUrl());
	const owner: NavOwner | null = named && { ...named, granted: permissionsOf(locals.owner) };
	return { owner };
};
