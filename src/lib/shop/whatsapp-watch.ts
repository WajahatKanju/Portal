/** Re-reads a status on an interval and whenever the tab comes back. */
export function watchStatus<T>(options: {
	read: () => Promise<T | null>;
	apply: (value: T) => void;
	paused: () => boolean;
	intervalMs?: number;
}): () => void {
	const { read, apply, paused, intervalMs = 5000 } = options;
	let stopped = false;
	let reading = false;

	async function check() {
		if (stopped || reading || paused() || document.visibilityState === 'hidden') return;
		reading = true;
		try {
			const value = await read();
			// The owner may have started something while we were waiting.
			if (value !== null && !stopped && !paused()) apply(value);
		} catch {
			// A missed check is retried on the next tick.
		} finally {
			reading = false;
		}
	}

	const timer = setInterval(check, intervalMs);
	window.addEventListener('focus', check);
	document.addEventListener('visibilitychange', check);
	return () => {
		stopped = true;
		clearInterval(timer);
		window.removeEventListener('focus', check);
		document.removeEventListener('visibilitychange', check);
	};
}
