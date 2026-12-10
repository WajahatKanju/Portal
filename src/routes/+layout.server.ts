import { getEdgeUrl } from '../lib/iam/runtime';
import { navOwner } from '../lib/iam/nav';
import type { LayoutServerLoad } from './$types';

/** Only what the nav needs. The tenant id and the rest stay on the server. */
export const load: LayoutServerLoad = async ({ locals, request }) => ({
	owner: await navOwner(locals.owner, request.headers.get('cookie') ?? '', getEdgeUrl())
});
