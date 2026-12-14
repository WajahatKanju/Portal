import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * All the text that makes up the public landing page: the page itself, its data and every component.
 * For tests that check what the page says, wherever in the split files it now lives.
 * Paths start from the project root, because vitest always runs there.
 */
export function landingSource(): string {
	const dir = join(process.cwd(), 'src/lib/landing');
	const page = readFileSync(join(process.cwd(), 'src/routes/(public)/+page.svelte'), 'utf8');
	const files = readdirSync(dir).filter((f) => f.endsWith('.svelte') || f === 'data.ts').sort();
	return [page, ...files.map((f) => readFileSync(join(dir, f), 'utf8'))].join('\n');
}
