import { describe, it, expect } from 'vitest';
import { agree, CYCLE, DOWN, flagAt, frameAt, holders, knowAt, POS, sales } from './sync-model';

describe('sync model', () => {
	it('everyone agrees once the cycle has settled', () => {
		expect(agree(CYCLE - 2.5)).toBe(100);
	});
	it('agreement drops while Branch A is offline', () => {
		expect(agree(DOWN[1] - 0.5)).toBeLessThan(100);
	});
	it('every place learns every sale before the cycle ends', () => {
		for (const s of sales) for (const h of holders) expect(knowAt[s.id][h]).toBeLessThan(CYCLE);
	});
	it('flags the shortage only after both last-bottle sales happened', () => {
		expect(flagAt).toBeGreaterThan(11.3);
	});
	it('has no packets left in flight at the end', () => {
		expect(frameAt(CYCLE - 1, POS.land).pk).toHaveLength(0);
		expect(frameAt(CYCLE - 1, POS.port).pk).toHaveLength(0);
	});
	it('stacks packets at Branch A\'s gateway during the outage', () => {
		expect(frameAt(10, POS.land).pk.length).toBeGreaterThan(0);
	});
});
