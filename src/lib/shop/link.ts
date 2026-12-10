// Pure helpers for POS claim-code linking. No I/O, so they are trivially testable.

export const CLAIM_CODE_MIN = 6;
export const CLAIM_CODE_MAX = 64;

/** Uppercase, drop spaces/junk, and format 9 bare characters as AAA-BBB-CCC. */
export function normalizeClaimCode(raw: string): string {
	const cleaned = raw
		.toUpperCase()
		.replace(/[^A-Z0-9-]/g, '')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
	if (/^[A-Z0-9]{9}$/.test(cleaned)) {
		return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
	}
	return cleaned;
}

/** Cheap client-side sanity check. The server is the real authority. */
export function isPlausibleClaimCode(raw: string): boolean {
	const code = normalizeClaimCode(raw);
	return (
		code.length >= CLAIM_CODE_MIN &&
		code.length <= CLAIM_CODE_MAX &&
		/^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(code)
	);
}

/** User-facing message for a failed link attempt. status 0 = network failure. */
export function linkErrorMessage(status: number): string {
	if (status === 0) return "Can't reach the portal. Check the internet connection.";
	if (status === 400 || status === 401 || status === 403 || status === 404) {
		return "That claim code isn't valid. Check it and try again.";
	}
	if (status === 410) {
		return 'That claim code has expired or was already used. Generate a new one.';
	}
	if (status === 429) return 'Too many attempts. Wait a minute and try again.';
	if (status >= 500) return 'The portal had a problem. Try again in a moment.';
	return `Unexpected response (${status}). Try again.`;
}
