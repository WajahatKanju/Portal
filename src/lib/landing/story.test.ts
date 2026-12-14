import { describe, expect, it } from 'vitest';
import { captionAt, dayMoney, moneyLeft, runningTotal } from './story';

describe('receipt', () => {
	it('adds up line by line', () => {
		expect([0, 0.02, 0.06, 0.1, 1].map(runningTotal)).toEqual([0, 360, 780, 900, 850]);
	});
});

describe('day money', () => {
	it('shows what is left', () => {
		expect(moneyLeft(dayMoney)).toBe(15750);
	});
});

describe('captions', () => {
	it('follow the story', () => {
		expect(captionAt(0)).toMatch('cashier');
		expect(captionAt(1)).toMatch('Done');
	});
});
