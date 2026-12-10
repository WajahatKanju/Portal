import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** The old shop list is retired; My Shops replaces it. */
export const GET: RequestHandler = () => redirect(307, '/shops');
