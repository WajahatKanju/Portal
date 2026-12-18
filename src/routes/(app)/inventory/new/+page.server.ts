import { fail, redirect } from '@sveltejs/kit';
import { can } from '../../../../lib/access';
import { name, rupees, wholeNumber, Refused } from '../../../../lib/inventory/changes';
import { text } from '../../../../lib/inventory/forms';
import { createProduct, loadCatalogFromMonitor } from '../../../../lib/inventory/source';
import { appPath } from '../../../../lib/paths';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const catalog = await loadCatalogFromMonitor(event);
	return { money: can(event.locals.owner, 'money.view'), shops: catalog.shops };
};

export const actions: Actions = {
	default: async (event) => {
		const form = await event.request.formData();
		try {
			const code = text(form, 'code').trim();
			if (!code || code.length > 40) throw new Refused('Product code: write between 1 and 40 characters.');
			const priceMinor = rupees(text(form, 'price'), 'Selling price');
			const costMinor = can(event.locals.owner, 'money.view') ? rupees(text(form, 'cost'), 'You pay') : undefined;
			const quantity = text(form, 'quantity').trim() ? wholeNumber(text(form, 'quantity'), 'How many do you have') : 0;
			await createProduct(event, {
				shopId: text(form, 'shopId'),
				name: name(text(form, 'name')),
				brand: '',
				category: text(form, 'category').trim().slice(0, 40),
				sku: code,
				costMinor: costMinor ?? 0,
				priceMinor: priceMinor ?? 0,
				quantity
			});
		} catch (problem) {
			if (problem instanceof Refused) return fail(400, { message: problem.message });
			throw problem;
		}
		redirect(303, appPath('/inventory?added=1'));
	}
};
