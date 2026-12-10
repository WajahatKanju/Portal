/** Which shape the pointer takes over a given element. */
export type CursorMode = 'default' | 'action' | 'native';

// Typing and picking keep the system cursor: the caret position matters there.
const NATIVE = 'textarea, select, input:not([type="radio"], [type="checkbox"], [type="button"], [type="submit"])';
const ACTION = 'a[href], button:not(:disabled), label, summary, [role="button"]';

export function cursorModeFor(target: Element | null): CursorMode {
	if (target?.closest(NATIVE)) return 'native';
	return target?.closest(ACTION) ? 'action' : 'default';
}
