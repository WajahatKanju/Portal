// Usage: node scripts/collect-proof.mjs ordering.json inventory.json
import { readFileSync, writeFileSync } from 'node:fs';
import { countResults } from '../src/lib/landing/count-results.js';

const target = 'src/lib/landing/proof-results.json';
const lines = process.argv.slice(2).flatMap((file) => readFileSync(file, 'utf8').split('\n'));
const totals = countResults(lines);
if (totals.passed + totals.failed === 0) {
	console.error('No test results found. Nothing written.');
	process.exit(1);
}
const previous = JSON.parse(readFileSync(target, 'utf8'));
const today = new Date().toLocaleDateString('en-CA');
writeFileSync(target, JSON.stringify({ ...previous, ...totals, measuredOn: today }, null, '\t') + '\n');
console.log(totals);
