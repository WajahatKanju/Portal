/** Asks Platform, through the edge, for a one-time POS claim code. */
export type ClaimResult =
	| { ok: true; code: string; expiresAt: string }
	| { ok: false; status: number; message: string };

export async function issueClaimCode(
	shopId: string,
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<ClaimResult> {
	const base = edge.replace(/\/+$/, '');
	let res: Response;
	try {
		res = await fetchFn(`${base}/v1/shops/${encodeURIComponent(shopId)}/installation-claim-codes`, {
			method: 'POST',
			headers: { Accept: 'application/json', Cookie: cookie },
			signal: AbortSignal.timeout(10_000)
		});
	} catch (failure) {
		if (failure instanceof DOMException && failure.name === 'TimeoutError') {
			return { ok: false, status: 504, message: 'Platform took too long to answer. Try again in a moment.' };
		}
		return { ok: false, status: 503, message: 'Could not reach Platform. Try again in a moment.' };
	}

	const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;

	if (!res.ok) {
		if (res.status === 401) return { ok: false, status: 401, message: 'Your session ended. Sign in again.' };
		const detail = typeof body?.message === 'string' ? body.message : `Platform answered ${res.status}.`;
		const hint = res.status === 403 ? ' Sign in with your authenticator code and try again.' : '';
		return { ok: false, status: res.status, message: `${detail}${hint}` };
	}
	if (typeof body?.claim_code !== 'string' || typeof body.expires_at !== 'string') {
		return { ok: false, status: 502, message: 'Platform sent an unexpected reply.' };
	}
	return { ok: true, code: body.claim_code, expiresAt: body.expires_at };
}
