import { describe, expect, it } from 'vitest';
import { cursorModeFor } from './cursor';

function element(html: string) {
	document.body.innerHTML = html;
	return document.querySelector('[data-target]');
}

describe('cursorModeFor', () => {
	it.each([
		['<a href="/shops" data-target>x</a>', 'action'],
		['<button><span data-target>x</span></button>', 'action'],
		['<button disabled data-target>x</button>', 'default'],
		['<p data-target>x</p>', 'default'],
		['<input data-target />', 'native'],
		['<select data-target></select>', 'native']
	])('%s is %s', (html, mode) => {
		expect(cursorModeFor(element(html))).toBe(mode);
	});

	it('is the default over nothing', () => {
		expect(cursorModeFor(null)).toBe('default');
	});
});
