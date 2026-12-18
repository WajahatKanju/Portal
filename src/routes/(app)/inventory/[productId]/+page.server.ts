import { error } from '@sveltejs/kit';
import { can } from '../../../../lib/access';
import * as changes from '../../../../lib/inventory/changes';
import type { Mode } from '../../../../lib/inventory/orders';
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
const action = (
	saved: string,
	mode: Mode,
	change: (p: Product, form: FormData, event: RequestEvent) => void,
	where: (form: FormData) => { shopId?: string; reason?: string } = () => ({})
) =>
	async (event: RequestEvent) => {
		const form = await event.request.formData();
		return attempt(async () => {
			const sent = await changeProduct(event, event.params.productId, mode, (p) => change(p, form, event), where(form));
			return { saved, sent: sent.lines };
		});
	};

export const actions: Actions = {
	details: action('Saved. Your shop will show the change within moments.', 'edit', (p, f, e) => changes.edit(p, details(f, e.locals.owner))),
	delivery: action(
		'Delivery sent to your shop.',
		'delivery',
		(p, f) =>
			changes.receive(p, {
				shopId: text(f, 'shopId'),
				variantId: text(f, 'variantId'),
				quantity: changes.wholeNumber(text(f, 'quantity')),
				batchNumber: text(f, 'batchNumber'),
				expiresOn: text(f, 'expiresOn')
			}),
		(f) => ({ shopId: text(f, 'shopId') })
	),
	count: action(
		'Count sent to your shop.',
		'count',
		(p, f) => changes.recount(p, text(f, 'shopId'), text(f, 'variantId'), changes.wholeNumber(text(f, 'count')), text(f, 'reason')),
		(f) => ({ shopId: text(f, 'shopId'), reason: text(f, 'reason') })
	)
};
