/** Turns a posted form into a change, and a refusal into a message on the page. */
import { fail } from '@sveltejs/kit';
import { can } from '../access';
import type { Owner } from '../auth/types';
import { Refused, type Details } from './changes';

export const text = (form: FormData, key: string): string => {
	const value = form.get(key);
	return typeof value === 'string' ? value : '';
};

export const details = (form: FormData, person: Owner | null): Details => ({
	name: text(form, 'name'),
	category: text(form, 'category'),
	unit: text(form, 'unit'),
	code: text(form, 'code'),
	price: text(form, 'price'),
	cost: can(person, 'money.view') ? text(form, 'cost') : undefined,
	lowAt: text(form, 'lowAt'),
	photo: text(form, 'photo')
});

export async function attempt<T>(work: () => Promise<T>) {
	try {
		return await work();
	} catch (problem) {
		if (problem instanceof Refused) return fail(400, { message: problem.message });
		throw problem;
	}
}
