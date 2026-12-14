import { describe, expect, it } from 'vitest';
import { sliceAt, sunAt } from './motion';

describe('sliceAt', () => {
	it('splits progress evenly and never runs past the end', () => {
		expect([0, 0.2, 0.99, 1].map((p) => sliceAt(p, 6))).toEqual([0, 1, 5, 5]);
	});
});

describe('sunAt', () => {
	it('rises on the left, peaks mid-day and sets on the right', () => {
		expect(sunAt(0)).toEqual({ x: 40, y: 190 });
		expect(sunAt(0.5)).toEqual({ x: 300, y: 60 });
		expect(sunAt(1)).toEqual({ x: 560, y: 190 });
	});
});
