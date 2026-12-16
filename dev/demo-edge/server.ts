/**
 * Demo edge: the one origin in front of everything, like the production Caddy.
 * Used only by scripts/demo-shop.sh.
 *
 *   sign-in, sessions, phone lookup, account  -> mock IAM (in this process)
 *   /v1/tenants/*, /v1/shops/*, /v1/installations/*  -> REAL Platform, principal set here
 *   /v1/sync/*, /monitor*, /healthz                  -> REAL Sync, session passed as a bearer token
 *   /__platform/*                                    -> REAL Platform, for Sync's monitor check
 *   everything else                                  -> the portal
 *
 * Principal headers are only ever set from a valid mock session, and a
 * request without one never reaches Platform. Lives outside src/ on purpose.
 */
import { createServer, request as httpRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import { connect } from 'node:net';
import { COOKIE_NAME, createMockEdge, OWNERS, PASSWORD, TOTP_CODE } from '../mock-iam/handler';

const port = Number(process.env.DEMO_EDGE_PORT ?? 18082);
const platform = new URL(process.env.DEMO_PLATFORM_URL ?? 'http://127.0.0.1:18085');
const sync = new URL(process.env.DEMO_SYNC_URL ?? 'http://127.0.0.1:18081');
const portal = new URL(process.env.DEMO_PORTAL_URL ?? 'http://127.0.0.1:15173');
const edge = createMockEdge();

const PLATFORM_PREFIXES = ['/v1/tenants', '/v1/shops/', '/v1/installations', '/v1/operations/'];
const SYNC_PREFIXES = ['/v1/sync/', '/monitor', '/healthz'];
const MOCK_PREFIXES = ['/pos/v1', '/v1/sign-in', '/v1/sessions', '/v1/setup', '/v1/mfa', '/v1/account', '/v1/owner', '/v1/shops', '/__mock'];
const under = (path: string, list: string[]) => list.some((p) => path === p.replace(/\/$/, '') || path.startsWith(p.endsWith('/') ? p : `${p}/`));

/** The session id behind a request: the mock cookie, or the bearer token Sync passes on. */
function sessionId(req: IncomingMessage): string | undefined {
	const bearer = String(req.headers.authorization ?? '').replace(/^Bearer\s+mock-/i, '');
	if (bearer && bearer !== req.headers.authorization) return bearer;
	for (const part of String(req.headers.cookie ?? '').split(';')) {
		const [name, ...rest] = part.trim().split('=');
		if (name === COOKIE_NAME) return rest.join('=') || undefined;
	}
	return undefined;
}

function session(req: IncomingMessage) {
	const id = sessionId(req);
	if (!id) return null;
	const out = edge.handle({ method: 'GET', path: '/v1/sessions/current', cookie: `${COOKIE_NAME}=${id}`, body: '' });
	if (out.status !== 200) return null;
	const json = out.json as { tenant_id: string; assurance: string };
	return { id, tenantId: json.tenant_id, assurance: json.assurance };
}

const clean = (req: IncomingMessage, target: URL, extra: Record<string, string>, drop: string[] = []) => {
	const headers: Record<string, string | string[] | undefined> = { ...req.headers, host: target.host };
	for (const h of Object.keys(headers)) if (h.startsWith('x-principal-')) delete headers[h]; // never trust the browser's
	for (const h of drop) delete headers[h];
	return { ...headers, ...extra };
};

function forward(target: URL, req: IncomingMessage, res: ServerResponse, extra: Record<string, string>, rewrite?: (p: string) => string) {
	const upstream = httpRequest(
		{ host: target.hostname, port: target.port, path: rewrite ? rewrite(req.url ?? '/') : req.url, method: req.method, headers: clean(req, target, extra) },
		(up) => {
			res.writeHead(up.statusCode ?? 502, up.headers);
			up.pipe(res);
		}
	);
	upstream.on('error', () => {
		if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
		res.end(JSON.stringify({ error: 'bad_gateway', message: 'A demo service is not answering.' }));
	});
	req.pipe(upstream);
}

const principal = (s: NonNullable<ReturnType<typeof session>>) => ({
	'X-Principal-Identity': `demo-owner-${s.tenantId}`,
	'X-Principal-Tenant': s.tenantId,
	'X-Principal-Roles': 'owner',
	'X-Principal-Assurance': s.assurance === 'mfa' ? 'mfa' : 'password'
});

const unauthorized = (res: ServerResponse) =>
	void res.writeHead(401, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'unauthorized', message: 'Sign in first.' }));

const server = createServer(async (req, res) => {
	const url = new URL(req.url ?? '/', 'http://demo');
	const path = url.pathname;

	if (under(path, SYNC_PREFIXES)) {
		// Sync forwards this bearer to Platform's monitor check, which is how it learns who is asking.
		const s = session(req);
		return forward(sync, req, res, s ? { authorization: `Bearer mock-${s.id}` } : {});
	}

	if (path.startsWith('/__platform/')) {
		const s = session(req);
		if (!s) return unauthorized(res);
		return forward(platform, req, res, principal(s), (p) => p.replace(/^\/__platform/, ''));
	}

	if (under(path, PLATFORM_PREFIXES) && !(path === '/v1/shops' && req.method === 'POST')) {
		const s = session(req);
		if (!s) return unauthorized(res);
		return forward(platform, req, res, principal(s));
	}

	if (under(path, MOCK_PREFIXES)) {
		const chunks: Buffer[] = [];
		for await (const chunk of req) chunks.push(chunk as Buffer);
		const out = edge.handle({
			method: req.method ?? 'GET',
			path,
			query: url.search.replace(/^\?/, ''),
			contentType: req.headers['content-type'],
			cookie: req.headers.cookie,
			idempotencyKey: String(req.headers['idempotency-key'] ?? '') || undefined,
			body: Buffer.concat(chunks).toString()
		});
		res.setHeader('Cache-Control', 'no-store');
		for (const [name, value] of Object.entries(out.headers ?? {})) res.setHeader(name, value);
		if (out.json === undefined) return void res.writeHead(out.status).end();
		return void res.writeHead(out.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(out.json));
	}

	return forward(portal, req, res, {});
});

// The live monitor is a WebSocket on Sync; pipe the upgrade straight through.
server.on('upgrade', (req, socket, head) => {
	const toSync = under(new URL(req.url ?? '/', 'http://demo').pathname, SYNC_PREFIXES);
	const target = toSync ? sync : portal;
	const s = toSync ? session(req) : null;
	const upstream = connect(Number(target.port), target.hostname, () => {
		const headers = { ...req.headers, host: target.host, ...(s ? { authorization: `Bearer mock-${s.id}` } : {}) };
		const lines = [`${req.method} ${req.url} HTTP/1.1`];
		for (const [k, v] of Object.entries(headers)) lines.push(`${k}: ${v}`);
		upstream.write(`${lines.join('\r\n')}\r\n\r\n`);
		if (head.length) upstream.write(head);
		socket.pipe(upstream).pipe(socket);
	});
	upstream.on('error', () => socket.destroy());
	socket.on('error', () => upstream.destroy());
});

server.listen(port, '127.0.0.1', () => {
	const owner = OWNERS.find((o) => o.totp) ?? OWNERS[0];
	console.log(`[demo-edge] http://127.0.0.1:${port}  platform ${platform.origin}  sync ${sync.origin}  portal ${portal.origin}`);
	console.log(`[demo-edge] DEMO_TENANT=${owner.tenantId} DEMO_PHONE=${owner.phone} DEMO_PASSWORD=${PASSWORD} DEMO_CODE=${TOTP_CODE}`);
});
