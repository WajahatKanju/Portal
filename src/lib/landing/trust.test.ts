import { landingSource } from './source';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');

describe('landing proof', () => {
	const page = landingSource();

	it('shows the three infographics', () => {
		for (const tag of ['<TrustEngine />', '<WholeSystem />', '<CatchUp />']) expect(page).toContain(tag);
	});

	it('no longer shows the old figures', () => {
		expect(page).not.toContain('1540');
		expect(page).not.toContain('automated test files');
	});
});
