/** Which shape the pointer takes over a given element. */
export type CursorMode = 'default' | 'action' | 'text' | 'native';

// Dropdowns and sliders need the system cursor.
const NATIVE = 'select, input[type="range"], input[type="file"], input[type="color"]';
const TYPING =
	'textarea, input:not([type="radio"], [type="checkbox"], [type="button"], [type="submit"], [type="range"], [type="file"], [type="color"])';
const ACTION =
	'a[href], button:not(:disabled), label, summary, [role="button"], input[type="radio"], input[type="checkbox"], input[type="button"], input[type="submit"]';
const READING = 'p, h1, h2, h3, h4, h5, h6, li, code, pre, blockquote, td, th, dt, dd';

export function cursorModeFor(target: Element | null): CursorMode {
	if (!target) return 'default';
	if (target.closest(NATIVE)) return 'native';
	if (target.closest(TYPING)) return 'text';
	if (target.closest(ACTION)) return 'action';
	return target.closest(READING) ? 'text' : 'default';
}

/** The link, button or label the pointer is over, if any. */
export const actionElement = (target: Element | null): Element | null => target?.closest(ACTION) ?? null;
