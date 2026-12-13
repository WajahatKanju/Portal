import type { PageServerLoad } from './$types';
import { loadCatalogFromMonitor } from '../../../../lib/inventory/source';

export const load: PageServerLoad = async (event) => loadCatalogFromMonitor(event);
