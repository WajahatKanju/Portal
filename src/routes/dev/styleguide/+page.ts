import { error } from '@sveltejs/kit';

/** Design workbench. Development only; not served by production builds. */
export const load = () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
};
