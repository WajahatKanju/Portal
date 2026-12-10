import { describe, expect, it } from 'vitest';
import { actionElement, cursorModeFor } from './cursor';

function element(html: string) {
	document.body.innerHTML = html;
	return document.querySelector('[data-target]');
}

describe('cursorModeFor', () => {
	it.each([
		['<a href="/shops" data-target>x</a>', 'action'],
		['<button><span data-target>x</span></button>', 'action'],
		['<button disabled data-target>x</button>', 'default'],
		['<p><a href="/x" data-target>x</a></p>', 'action'],
		['<input type="checkbox" data-target />', 'action'],
		['<p data-target>x</p>', 'text'],
		['<h2 data-target>x</h2>', 'text'],
		['<code data-target>x</code>', 'text'],
		['<div data-target>x</div>', 'default'],
		['<input data-target />', 'text'],
		['<textarea data-target></textarea>', 'text'],
		['<select data-target></select>', 'native']
	])('%s is %s', (html, mode) => {
		expect(cursorModeFor(element(html))).toBe(mode);
	});

	it('is the default over nothing', () => {
		expect(cursorModeFor(null)).toBe('default');
	});
});

describe('actionElement', () => {
	it('finds the button around the pointer target', () => {
		document.body.innerHTML = '<button id="b"><span data-target>x</span></button>';
		expect(actionElement(document.querySelector('[data-target]'))?.id).toBe('b');
	});
	it('is null over plain content', () => {
		document.body.innerHTML = '<div data-target>x</div>';
		expect(actionElement(document.querySelector('[data-target]'))).toBeNull();
	});
});
