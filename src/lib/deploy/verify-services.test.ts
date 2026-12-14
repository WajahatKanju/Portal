import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const SCRIPT = path.resolve(import.meta.dirname, '../../../deploy/verify-services.sh');

interface MockReply {
	status: number;
	headers?: Record<string, string>;
	body?: string;
}

type Handler = (req: IncomingMessage) => MockReply;

const servers: Server[] = [];

async function startMockEdge(handler: Handler): Promise<string> {
	const server = createServer((req: IncomingMessage, res: ServerResponse) => {
		const reply = handler(req);
		res.writeHead(reply.status, reply.headers);
		res.end(reply.body ?? '');
	});
	servers.push(server);
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
	const addr = server.address();
	if (!addr || typeof addr === 'string') throw new Error('Expected TCP address');
	return `http://127.0.0.1:${addr.port}`;
}

function healthyReply(req: IncomingMessage): MockReply {
	const url = (req.url ?? '/').split('?')[0];
	if (['/', '/login', '/register', '/recover', '/docs'].includes(url)) {
		return { status: 200, headers: { 'x-sveltekit-page': 'true' }, body: '<html>ok</html>' };
	}
	if (['/shops', '/inventory', '/messages', '/account', '/create-storefront'].includes(url)) {
		return { status: 303, headers: { location: '/login' } };
	}
	if (url === '/v1/sessions/current') return { status: 401, body: '{"error":"unauthorized"}' };
	if (url === '/readyz') return { status: 200, body: '{"status":"ready"}' };
	if (url.startsWith('/v1/tenants/')) return { status: 401, body: '{"error":"unauthorized"}' };
	if (url === '/healthz') return { status: 200, body: '{"ok":true,"data":{"status":"ok"}}' };
	if (url === '/v1/sync/monitor/scope') return { status: 401, body: '{"error":"unauthorized"}' };
	if (url === '/v1/owner/senders' || url.startsWith('/v1/owner/messages/')) {
		return { status: 401, body: '{"error":"unauthorized"}' };
	}
	return { status: 404, headers: { 'x-sveltekit-page': 'true' }, body: 'not found' };
}

async function runVerify(baseUrl: string, localUrl?: string): Promise<{ code: number; stdout: string; stderr: string }> {
	const args = localUrl ? [baseUrl, localUrl] : [baseUrl];
	try {
		const { stdout, stderr } = await execFileAsync('bash', [SCRIPT, ...args], {
			env: { ...process.env, VERIFY_TIMEOUT: '2' }
		});
		return { code: 0, stdout, stderr };
	} catch (err) {
		const e = err as { code?: number; stdout?: string; stderr?: string };
		return { code: typeof e.code === 'number' ? e.code : 1, stdout: e.stdout ?? '', stderr: e.stderr ?? '' };
	}
}

afterEach(async () => {
	await Promise.all(servers.splice(0).map((s) => new Promise<void>((resolve) => s.close(() => resolve()))));
});

describe('deploy/verify-services.sh', () => {
	it('passes when portal and all upstream services respond as expected', async () => {
		const base = await startMockEdge(healthyReply);
		const res = await runVerify(base, base);
		expect(res.code).toBe(0);
		expect(res.stdout).toContain('ALL CHECKS PASSED');
	});

	it('fails when Messaging /v1/owner/* falls through to SvelteKit 404', async () => {
		const base = await startMockEdge((req) => {
			if ((req.url ?? '').startsWith('/v1/owner/')) {
				return { status: 404, headers: { 'x-sveltekit-page': 'true' }, body: '404' };
			}
			return healthyReply(req);
		});
		const res = await runVerify(base);
		expect(res.code).toBe(1);
		expect(res.stderr).toContain('Messaging');
		expect(res.stderr).toContain('fell through to SvelteKit');
	});

	it('fails when Sync /v1/sync/monitor/scope returns 404', async () => {
		const base = await startMockEdge((req) => {
			if ((req.url ?? '').startsWith('/v1/sync/monitor/scope')) {
				return { status: 404, body: '404 page not found' };
			}
			return healthyReply(req);
		});
		const res = await runVerify(base);
		expect(res.code).toBe(1);
		expect(res.stderr).toContain('Sync');
		expect(res.stderr).toContain('404');
	});

	it('fails when Platform /readyz is unavailable (503)', async () => {
		const base = await startMockEdge((req) => {
			if (req.url === '/readyz') return { status: 503, body: 'unavailable' };
			return healthyReply(req);
		});
		const res = await runVerify(base);
		expect(res.code).toBe(1);
		expect(res.stderr).toContain('Platform');
		expect(res.stderr).toContain('503');
	});

	it('fails when IAM /v1/sessions/current is down (502)', async () => {
		const base = await startMockEdge((req) => {
			if (req.url === '/v1/sessions/current') return { status: 502, body: 'bad gateway' };
			return healthyReply(req);
		});
		const res = await runVerify(base);
		expect(res.code).toBe(1);
		expect(res.stderr).toContain('IAM');
		expect(res.stderr).toContain('502');
	});

	it('fails when Platform WhatsApp /v1/tenants/*/whatsapp returns 503', async () => {
		const base = await startMockEdge((req) => {
			if ((req.url ?? '').endsWith('/whatsapp')) return { status: 503, body: 'unavailable' };
			return healthyReply(req);
		});
		const res = await runVerify(base);
		expect(res.code).toBe(1);
		expect(res.stderr).toContain('Platform WhatsApp');
		expect(res.stderr).toContain('503');
	});
});
