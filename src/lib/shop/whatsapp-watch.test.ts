import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchStatus } from './whatsapp-watch';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('watchStatus', () => {
	it('applies each reading until stopped', async () => {
		const apply = vi.fn();
		const stop = watchStatus({ read: async () => 'linked', apply, paused: () => false, intervalMs: 100 });
		await vi.advanceTimersByTimeAsync(250);
		expect(apply).toHaveBeenCalledTimes(2);
		stop();
		await vi.advanceTimersByTimeAsync(500);
		expect(apply).toHaveBeenCalledTimes(2);
	});

	it('does not read while paused', async () => {
		const read = vi.fn(async () => 'x');
		const stop = watchStatus({ read, apply: vi.fn(), paused: () => true, intervalMs: 100 });
		await vi.advanceTimersByTimeAsync(500);
		expect(read).not.toHaveBeenCalled();
		stop();
	});

	it('survives a failed or empty reading', async () => {
		const apply = vi.fn();
		let n = 0;
		const read = async () => {
			n++;
			if (n === 1) throw new Error('offline');
			return n === 2 ? null : 'back';
		};
		const stop = watchStatus({ read, apply, paused: () => false, intervalMs: 100 });
		await vi.advanceTimersByTimeAsync(300);
		expect(apply.mock.calls).toEqual([['back']]);
		stop();
	});
});
