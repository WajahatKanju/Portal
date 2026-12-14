import { describe, expect, it } from 'vitest';
import { pinnedScroll } from './pinned-scroll';

const screen = { railHeight: 3400, stageHeight: 600, viewportHeight: 1000 };
const at = (railTop: number) => pinnedScroll({ ...screen, railTop });

describe('pinnedScroll', () => {
	it('pins the stage in the middle of the screen', () => {
		expect(at(0).top).toBe(200);
	});

	it('never pins under the top bar', () => {
		expect(pinnedScroll({ ...screen, viewportHeight: 620, railTop: 0 }).top).toBe(76);
	});

	it('has not started while the stage is still low on the screen', () => {
		expect(at(900).progress).toBe(0);
	});

	it('is already playing when the stage reaches the middle', () => {
		expect(at(200).progress).toBeGreaterThan(0.1);
	});

	it('finishes exactly when the stage lets go', () => {
		expect(at(-2600).progress).toBe(1);
	});
});
