import { redirect } from '@sveltejs/kit';
import { appPath } from '../../lib/paths';
import type { PageServerLoad } from './$types';

/** Signed-in owners skip the marketing page. */
export const load: PageServerLoad = async ({ parent }) => {
	const { owner } = await parent();
	if (owner) redirect(303, appPath('/shops'));
};
