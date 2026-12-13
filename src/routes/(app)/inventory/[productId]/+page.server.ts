import { error } from '@sveltejs/kit';
import { can } from '../../../../lib/access';
import * as changes from '../../../../lib/inventory/changes';
import { attempt, details, text } from '../../../../lib/inventory/forms';
import type { Product } from '../../../../lib/inventory/model';
import { changeProduct, loadCatalogFromMonitor } from '../../../../lib/inventory/source';
import type { Actions, PageServerLoad, RequestEvent } from './$types';

export const load: PageServerLoad = async (event) => {
	const catalog = await loadCatalogFromMonitor(event);
	let product: Product | undefined;
	for (const p of catalog.products) {
		if (p.id === event.params.productId) {
			product = p;
			break;
		}
	}
	if (!product) error(404, 'We couldn\'t find that product.');
	return {
		product,
		shops: catalog.shops,
		sample: catalog.sample,
		view: event.url.searchParams.get('view') ?? 'overview',
		canEdit: can(event.locals.owner, 'products.edit'),
		money: can(event.locals.owner, 'money.view')
	};
};

/** Reads the form, makes one change, and says what happened. */
const action = (saved: string, change: (p: Product, form: FormData, event: RequestEvent) => void) =>
	async (event: RequestEvent) => {
		const form = await event.request.formData();
		return attempt(async () => {
			await changeProduct(event.locals.owner, event.params.productId, (p) => change(p, form, event));
			return { saved };
		});
	};

export const actions: Actions = {
	details: action('Product saved.', (p, f, e) => changes.edit(p, details(f, e.locals.owner))),
	delivery: action('Delivery added.', (p, f) =>
		changes.receive(p, {
			shopId: text(f, 'shopId'),
			variantId: text(f, 'variantId'),
			quantity: changes.wholeNumber(text(f, 'quantity')),
			batchNumber: text(f, 'batchNumber'),
			expiresOn: text(f, 'expiresOn')
		})
	),
	count: action('Stock updated.', (p, f) =>
		changes.recount(p, text(f, 'shopId'), text(f, 'variantId'), changes.wholeNumber(text(f, 'count')), text(f, 'reason'))
	),
	discard: action('Batch removed from your shelves.', (p, f) => changes.discard(p, text(f, 'batchId'))),
	option: action('Option added.', (p, f) => changes.addOption(p, text(f, 'label'), text(f, 'price'), text(f, 'currentName')))
};
