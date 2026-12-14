/**
 * Totals from the lines of `go test -json`.
 * @param {string[]} lines
 */
export function countResults(lines) {
	/** @type {{ passed: number, failed: number, skipped: number, races: number }} */
	const totals = { passed: 0, failed: 0, skipped: 0, races: 0 };
	/** @type {Record<string, 'passed' | 'failed' | 'skipped'>} */
	const outcome = { pass: 'passed', fail: 'failed', skip: 'skipped' };
	for (const line of lines) {
		if (!line.startsWith('{')) continue;
		const event = JSON.parse(line);
		if (event.Output?.includes('WARNING: DATA RACE')) totals.races += 1;
		const key = outcome[event.Action];
		// A package that fails to build has no test name, and must still count as a failure.
		if (key && (event.Test || key === 'failed')) totals[key] += 1;
	}
	return totals;
}
