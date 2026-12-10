/**
 * POS hosts linked to a shop. Platform lists redacted installation ids and
 * their states; revoking one asks Sync to stop accepting that device key.
 */
export type InstallationState = 'active' | 'revocation_pending' | string;

export interface Installation {
	id: string;
	status: InstallationState;
}

export type InstallationsResult<T> = { ok: true; value: T } | { ok: false; status: number; message: string };

async function readJson(res: Response): Promise<Record<string, unknown>> {
	try {
		const body: unknown = await res.json();
		return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
	} catch {
		return {};
	}
}
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

function explain(status: number, detail: string): string {
	switch (status) {
		case 401:
			return 'Your session ended. Sign in again.';
		case 403:
			return 'Sign in with your authenticator code to manage linked POS computers.';
		case 404:
			return 'That shop is not available for this business.';
		case 409:
			return detail || 'That change conflicts with an existing request. Try again.';
		case 429:
			return 'Too many attempts. Wait a minute and try again.';
		default:
			return detail || `Platform answered ${status}. Try again in a moment.`;
	}
}

export async function listInstallations(
	shopId: string,
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<InstallationsResult<Installation[]>> {
	const base = edge.replace(/\/+$/, '');
	let res: Response;
	try {
		res = await fetchFn(`${base}/v1/shops/${encodeURIComponent(shopId)}/installations`, {
			headers: { Accept: 'application/json', Cookie: cookie },
			signal: AbortSignal.timeout(8_000)
		});
	} catch {
		return { ok: false, status: 503, message: 'Could not reach Platform. Try again in a moment.' };
	}
	const body = await readJson(res);
	if (!res.ok) return { ok: false, status: res.status, message: explain(res.status, str(body.message)) };
	const rows = Array.isArray(body.installations) ? body.installations : [];
	const installations = rows.flatMap<Installation>((row) => {
		if (typeof row !== 'object' || row === null) return [];
		const record = row as Record<string, unknown>;
		const id = str(record.installation_id);
		const status = str(record.status);
		return id ? [{ id, status }] : [];
	});
	return { ok: true, value: installations };
}

export async function revokeInstallation(
	installationId: string,
	reason: string,
	idempotencyKey: string,
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<InstallationsResult<null>> {
	const base = edge.replace(/\/+$/, '');
	let res: Response;
	try {
		res = await fetchFn(`${base}/v1/installations/${encodeURIComponent(installationId)}/revoke`, {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'Idempotency-Key': idempotencyKey,
				Cookie: cookie
			},
			body: JSON.stringify({ reason }),
			signal: AbortSignal.timeout(10_000)
		});
	} catch {
		return { ok: false, status: 503, message: 'Could not reach Platform. Try again in a moment.' };
	}
	const body = await readJson(res);
	if (!res.ok) return { ok: false, status: res.status, message: explain(res.status, str(body.message)) };
	return { ok: true, value: null };
}
