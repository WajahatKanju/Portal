import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultTheme, themeById, themes } from './theme';

const css = ['tokens', 'themes']
	.map((name) => readFileSync(`src/lib/styles/${name}.css`, 'utf8'))
	.join('\n');

describe('themes', () => {
	it('falls back to the default for an unknown or missing id', () => {
		expect(themeById('nope')).toBe(defaultTheme);
		expect(themeById(null)).toBe(defaultTheme);
	});

	it('has unique ids', () => {
		expect(new Set(themes.map((t) => t.id)).size).toBe(themes.length);
	});

	it('has CSS tokens for every theme except the default', () => {
		for (const theme of themes.filter((t) => t !== defaultTheme)) {
			expect(css).toContain(`[data-theme='${theme.id}']`);
		}
	});
});
