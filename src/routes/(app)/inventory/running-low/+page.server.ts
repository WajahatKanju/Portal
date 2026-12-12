import { loadCatalog } from '../../../../lib/inventory/source';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => loadCatalog(locals.owner);
