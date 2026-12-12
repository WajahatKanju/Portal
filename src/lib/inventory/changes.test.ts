import { describe, expect, it } from 'vitest';
import { addOption, discard, receive, recount, Refused, rupees } from './changes';
import { available, type Product } from './model';
import { changeProduct, createProduct, loadCatalog } from './source';

const sugar = (): Product => ({ id: 'x', name: 'Sugar', stock: [{ shopId: 'main', onShelf: 10, setAside: 0 }] });
const delivery = { shopId: 'main', variantId: '', quantity: 5, batchNumber: 'B1', expiresOn: '2099-01-01' };

describe('changing products', () => {
	it('adds a delivery with its batch, then takes the batch away again', () => {
		const p = sugar();
		receive(p, delivery);
		expect(available(p)).toBe(15);
		discard(p, p.batches![0].id);
		expect(available(p)).toBe(10);
		expect(p.batches).toEqual([]);
		expect(p.activity!.map((a) => a.kind)).toEqual(['removed', 'delivery']);
	});

	it('needs a reason to fix a count, and keeps batches within it', () => {
		const p = sugar();
		receive(p, delivery);
		expect(() => recount(p, 'main', '', 2, '')).toThrow(Refused);
		recount(p, 'main', '', 2, 'Damaged');
		expect(p.batches![0].quantity).toBe(2);
	});

	it('keeps the old stock when the first option is added', () => {
		const p = sugar();
		addOption(p, 'Large', '200', 'Small');
		expect(p.variants!.map((v) => v.name)).toEqual(['Small', 'Large']);
		expect(available(p)).toBe(10);
	});

	it('reads money carefully', () => {
		expect(rupees('1,250.50', 'Price')).toBe(125050);
		expect(() => rupees('-3', 'Price')).toThrow(Refused);
	});

	it('refuses people who may not edit, unknown shops, and half-finished changes', async () => {
		const owner = { tenantId: 'edit-test', assurance: 'mfa' };
		const cashier = { ...owner, role: 'cashier' };
		await expect(createProduct(cashier, () => {})).rejects.toThrow(Refused);
		await expect(changeProduct(cashier, 'sugar', (p) => (p.name = 'x'))).rejects.toThrow(Refused);
		await expect(changeProduct(owner, 'sugar', (p) => receive(p, { ...delivery, shopId: 'not-mine' }))).rejects.toThrow(Refused);
		const before = (await loadCatalog(owner)).products.find((p) => p.id === 'sugar')!;
		expect(before.stock.map((s) => s.shopId)).toEqual(['main', 'bakery']);
		// One business never sees another's changes.
		await changeProduct(owner, 'sugar', (p) => (p.name = 'Mine'));
		const other = await loadCatalog({ ...owner, tenantId: 'someone-else' });
		expect(other.products.find((p) => p.id === 'sugar')!.name).toBe('Sugar 1 kg');
	});
});
