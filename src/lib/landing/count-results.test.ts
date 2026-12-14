import { describe, expect, it } from 'vitest';
import { countResults } from './count-results.js';

const event = (Action: string, Test?: string, Output?: string) => JSON.stringify({ Action, Test, Output });

describe('countResults', () => {
	it('counts tests, not package summaries', () => {
		const totals = countResults([event('pass', 'A'), event('skip', 'B'), event('pass'), 'noise']);
		expect(totals).toEqual({ passed: 1, failed: 0, skipped: 1, races: 0 });
	});

	it('never hides a failed build or a data race', () => {
		const totals = countResults([event('fail'), event('output', 'A', 'WARNING: DATA RACE\n')]);
		expect(totals).toMatchObject({ failed: 1, races: 1 });
	});
});
