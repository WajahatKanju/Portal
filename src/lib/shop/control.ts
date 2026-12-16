/**
 * What the owner can ask of a till from the portal, and what came back.
 * Talks to Platform through the edge with the owner's session; Platform signs
 * every command, so nothing here can forge one.
 */
export type Field = {
	name: string;
	label: string;
	type: 'text' | 'number' | 'pin';
	hint?: string;
	optional?: boolean;
};

export type KindSpec = {
	kind: string;
	label: string;
	/** Fields the owner fills in. Empty means the details are raw JSON (advanced). */
	fields: Field[];
	lockable: boolean;
	/** Only for kinds whose details are a whole document. */
	rawExample?: string;
};

const LOCATION: Field = { name: 'location', label: 'Location', type: 'text', hint: 'The stock location id, as the till names it.' };
const SKU: Field = { name: 'sku', label: 'Product code (SKU)', type: 'text' };

export const CONTROL_KINDS: readonly KindSpec[] = [
	{
		kind: 'pricing.set_base_price',
		label: 'Set a price',
		fields: [
			SKU,
			LOCATION,
			{ name: 'unit_price_minor', label: 'Price in the smallest unit', type: 'number', hint: 'For example 4500 for 45.00.' }
		],
		lockable: true
	},
	{
		kind: 'inventory.set_stock_to',
		label: 'Set a stock count',
		fields: [SKU, LOCATION, { name: 'quantity', label: 'Counted quantity', type: 'number' }],
		lockable: false
	},
	{
		kind: 'inventory.set_reorder_threshold',
		label: 'Set a reorder level',
		fields: [SKU, LOCATION, { name: 'threshold', label: 'Reorder when stock falls to', type: 'number' }],
		lockable: true
	},
	{
		kind: 'catalog.update_product',
		label: 'Rename a product',
		fields: [
			{ name: 'product_id', label: 'Product id', type: 'text' },
			{ name: 'name', label: 'New name', type: 'text' }
		],
		lockable: true
	},
	{
		kind: 'settings.put',
		label: 'Change a shop setting',
		fields: [
			{ name: 'setting', label: 'Setting name', type: 'text', hint: 'For example AbsoluteMinProfitMinor.' },
			{ name: 'value', label: 'Value', type: 'number' }
		],
		lockable: true
	},
	{
		kind: 'iam.person.change_pin',
		label: 'Change a staff PIN',
		fields: [
			{ name: 'identity_id', label: 'Person id', type: 'text' },
			{ name: 'pin', label: 'New PIN', type: 'pin', hint: 'Four to eight digits.' }
		],
		lockable: true
	},
	{
		kind: 'policy.apply_preset',
		label: 'Apply a policy preset',
		fields: [],
		lockable: true,
		rawExample: '{"expected_version":0,"preset":{"name":"standard","version":1,"policies":[],"settings":[]}}'
	},
	{
		kind: 'policy.edit',
		label: 'Edit policies (advanced)',
		fields: [],
		lockable: true,
		rawExample: '{"expected_version":0,"document":{}}'
	}
];

export type ControlKind = string;

export type Outcome = {
	installation_id: string;
	delegate?: string;
	delegate_name?: string;
	state: 'applied' | 'rejected' | 'expired';
	code?: string;
	message?: string;
	at: string;
};
export type ControlCommand = {
	id: string;
	seq: number;
	kind: string;
	target?: string;
	important: boolean;
	issued_by: string;
	issued_at: string;
	expires_at?: string;
	payload: unknown;
	outcomes?: Outcome[];
};
export type Till = {
	installation_id: string;
	platform_installation_id?: string;
	reported_at: string;
	control_cursor: number;
	pending_outcomes: number;
	last_error?: string;
};
export type JournalEntry = {
	installation_id: string;
	id: number;
	at: string;
	device_id: string;
	cashier_id: string;
	op: string;
	ok: boolean;
	code?: string;
};

export type Result<T> = { ok: true; value: T } | { ok: false; status: number; message: string };

async function call<T>(
	method: 'GET' | 'POST',
	path: string,
	cookie: string,
	edge: string,
	fetchFn: typeof fetch,
	opts: { body?: unknown; idempotencyKey?: string } = {}
): Promise<Result<Record<string, unknown> & T>> {
	const headers: Record<string, string> = { Accept: 'application/json', Cookie: cookie };
	if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
	if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
	let res: Response;
	try {
		res = await fetchFn(`${edge.replace(/\/+$/, '')}${path}`, {
			method,
			headers,
			body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
			signal: AbortSignal.timeout(10_000)
		});
	} catch (failure) {
		if (failure instanceof DOMException && failure.name === 'TimeoutError')
			return { ok: false, status: 504, message: 'Platform took too long to answer. Try again in a moment.' };
		return { ok: false, status: 503, message: 'Could not reach Platform. Try again in a moment.' };
	}
	const body = (await res.json().catch(() => null)) as (Record<string, unknown> & T) | null;
	if (!res.ok) {
		if (res.status === 401) return { ok: false, status: 401, message: 'Your session ended. Sign in again.' };
		const detail = typeof body?.message === 'string' ? body.message : `Platform answered ${res.status}.`;
		const hint = res.status === 403 ? ' Sign in with your authenticator code and try again.' : '';
		return { ok: false, status: res.status, message: `${detail}${hint}` };
	}
	if (!body) return { ok: false, status: 502, message: 'Platform sent an unexpected reply.' };
	return { ok: true, value: body };
}

const shopPath = (shopId: string, tail: string) => `/v1/shops/${encodeURIComponent(shopId)}/${tail}`;

export async function loadControl(shopId: string, cookie: string, edge: string, fetchFn: typeof fetch = fetch) {
	const [commands, tills, journal] = await Promise.all([
		call<{ commands: ControlCommand[] }>('GET', shopPath(shopId, 'control-commands?limit=30'), cookie, edge, fetchFn),
		call<{ tills: Till[] }>('GET', shopPath(shopId, 'tills'), cookie, edge, fetchFn),
		call<{ entries: JournalEntry[] }>('GET', shopPath(shopId, 'audit-journal?limit=30'), cookie, edge, fetchFn)
	]);
	const failure = [commands, tills, journal].find((r) => !r.ok);
	return {
		commands: commands.ok && Array.isArray(commands.value.commands) ? commands.value.commands : [],
		tills: tills.ok && Array.isArray(tills.value.tills) ? tills.value.tills : [],
		journal: journal.ok && Array.isArray(journal.value.entries) ? journal.value.entries : [],
		failure: failure && !failure.ok ? failure.message : null
	};
}

export type IssueInput = {
	kind: string;
	payload: string;
	important: boolean;
	expiresInHours: number;
	key: string;
	/** A till's platform installation id, or '' for every till in the shop. */
	target: string;
	/** Send to every active shop of the business. A single till cannot be chosen then. */
	everywhere: boolean;
};

const NUMBER = /^-?\d+$/;

/** Turns what the owner typed into the details the till expects, or says what is wrong. */
export function buildPayload(spec: KindSpec, form: FormData): Result<Record<string, unknown>> {
	if (spec.fields.length === 0) {
		let body: unknown;
		try {
			body = JSON.parse(String(form.get('payload') ?? ''));
		} catch {
			return { ok: false, status: 400, message: 'The details must be valid JSON, like the example shown.' };
		}
		if (body === null || typeof body !== 'object' || Array.isArray(body))
			return { ok: false, status: 400, message: 'The details must be a JSON object, like the example shown.' };
		return { ok: true, value: body as Record<string, unknown> };
	}
	const values: Record<string, string | number> = {};
	for (const f of spec.fields) {
		const raw = String(form.get(`f_${f.name}`) ?? '').trim();
		if (raw === '') {
			if (f.optional) continue;
			return { ok: false, status: 400, message: `Fill in “${f.label}”.` };
		}
		if (f.type === 'number') {
			if (!NUMBER.test(raw) || !Number.isSafeInteger(Number(raw)))
				return { ok: false, status: 400, message: `“${f.label}” must be a whole number.` };
			values[f.name] = Number(raw);
		} else if (f.type === 'pin') {
			if (!/^\d{4,8}$/.test(raw)) return { ok: false, status: 400, message: `“${f.label}” must be four to eight digits.` };
			values[f.name] = raw;
		} else {
			if (raw.length > 200) return { ok: false, status: 400, message: `“${f.label}” is too long.` };
			values[f.name] = raw;
		}
	}
	if (spec.kind === 'settings.put') return { ok: true, value: { settings: { [String(values.setting)]: values.value } } };
	return { ok: true, value: values };
}

/** Checks the form before anything is sent, so the owner gets a plain message. */
export function parseIssue(form: FormData): Result<IssueInput & { body: unknown }> {
	const kind = String(form.get('kind') ?? '');
	const spec = CONTROL_KINDS.find((k) => k.kind === kind);
	if (!spec) return { ok: false, status: 400, message: 'Choose what you want the till to do.' };
	const built = buildPayload(spec, form);
	if (!built.ok) return built;
	const body = built.value;
	const hours = Number(form.get('expiresInHours') ?? 0);
	if (!Number.isFinite(hours) || hours < 0 || hours > 24 * 30)
		return { ok: false, status: 400, message: 'Expiry must be between 0 and 720 hours.' };
	const key = String(form.get('key') ?? '');
	if (!/^[A-Za-z0-9._:-]{8,128}$/.test(key)) return { ok: false, status: 400, message: 'Reload the page and try again.' };
	const scope = String(form.get('scope') ?? 'shop');
	const everywhere = scope === 'business';
	const target = scope === 'till' ? String(form.get('target') ?? '') : '';
	if (scope === 'till' && !/^[0-9a-fA-F-]{36}$/.test(target))
		return { ok: false, status: 400, message: 'Choose which till should do this.' };
	return {
		ok: true,
		value: {
			kind,
			payload: JSON.stringify(body),
			important: spec.lockable && form.get('important') === 'on',
			expiresInHours: hours,
			key,
			target,
			everywhere,
			body
		}
	};
}

export type Issued = { commands: ControlCommand[]; failed: Record<string, string> };

export async function issueControl(
	shopId: string,
	tenantId: string,
	input: IssueInput & { body: unknown },
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<Result<Issued>> {
	const body = {
		kind: input.kind,
		payload: input.body,
		important: input.important,
		expires_in_seconds: Math.round(input.expiresInHours * 3600),
		...(input.target ? { target: input.target } : {})
	};
	if (input.everywhere) {
		const sent = await call<Issued>('POST', `/v1/tenants/${encodeURIComponent(tenantId)}/control-commands`, cookie, edge, fetchFn, {
			idempotencyKey: input.key,
			body
		});
		if (!sent.ok) return sent;
		const commands = Array.isArray(sent.value.commands) ? (sent.value.commands as ControlCommand[]) : [];
		const failed = (sent.value.failed ?? {}) as Record<string, string>;
		return { ok: true, value: { commands, failed } };
	}
	const sent = await call<ControlCommand>('POST', shopPath(shopId, 'control-commands'), cookie, edge, fetchFn, {
		idempotencyKey: input.key,
		body
	});
	if (!sent.ok) return sent;
	if (typeof sent.value.id !== 'string') return { ok: false, status: 502, message: 'Platform sent an unexpected reply.' };
	return { ok: true, value: { commands: [sent.value as ControlCommand], failed: {} } };
}

const STATE_LABEL: Record<string, string> = {
	applied: 'Done',
	rejected: 'Refused',
	expired: 'Expired before it was heard'
};

/** One till's answer in a plain line, naming the till that actually acted when it was a follower. */
export function describeAnswer(o: Outcome, name: (id: string) => string = (id) => id): string {
	const who = o.delegate_name ? `${o.delegate_name} (via ${name(o.installation_id)})` : name(o.installation_id);
	const base = STATE_LABEL[o.state] ?? o.state;
	return `${who}: ${o.message ? `${base}, ${o.message}` : base}`;
}

/** The history table's summary: how many tills answered and whether any refused. */
export function describeOutcome(c: Pick<ControlCommand, 'outcomes'>): string {
	const outs = c.outcomes ?? [];
	if (outs.length === 0) return 'Waiting for the tills';
	const refused = outs.filter((o) => o.state === 'rejected');
	if (refused.length > 0) {
		const first = refused[0];
		const more = refused.length > 1 ? ` (+${refused.length - 1} more)` : '';
		return `Till refused it${first.message ? `: ${first.message}` : ''}${more}`;
	}
	const done = outs.filter((o) => o.state === 'applied').length;
	if (done === outs.length) return outs.length === 1 ? 'Done on the till' : `Done on ${done} tills`;
	return `${done} of ${outs.length} answers are done`;
}

/** How long since a till last said anything, for the freshness column. */
export function freshness(till: Pick<Till, 'reported_at'>, now: number = Date.now()): 'live' | 'recent' | 'stale' {
	const age = now - Date.parse(till.reported_at);
	if (!Number.isFinite(age)) return 'stale';
	if (age < 3 * 60_000) return 'live';
	if (age < 30 * 60_000) return 'recent';
	return 'stale';
}
