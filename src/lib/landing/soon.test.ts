import { landingSource } from './source';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const page = landingSource();

describe('landing statuses', () => {
	it('shows built protections as ready', () => {
		for (const title of ['A record nobody can quietly change', 'A personal PIN at the counter', 'Only approved devices']) {
			const line = page.split('\n').find((l) => l.includes(`title: '${title}'`));
			expect(line).toContain("s: 'now'");
		}
	});

	it('shows the customer app as coming soon', () => {
		expect(page).toContain('<CustomerApp />');
		expect(page).toContain('title="An app for your customers"');
	});
});
