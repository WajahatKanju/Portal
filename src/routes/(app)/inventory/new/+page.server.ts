import { redirect } from '@sveltejs/kit';
import { can } from '../../../../lib/access';
import { edit } from '../../../../lib/inventory/changes';
import { attempt, details } from '../../../../lib/inventory/forms';
import { createProduct } from '../../../../lib/inventory/source';
import { appPath } from '../../../../lib/paths';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({ money: can(locals.owner, 'money.view') });

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const form = await request.formData();
		const result = await attempt(() => createProduct(locals.owner, (p) => edit(p, details(form, locals.owner))));
		if (typeof result === 'string') redirect(303, appPath(`/inventory/${result}?view=stock`));
		return result;
	}
};
