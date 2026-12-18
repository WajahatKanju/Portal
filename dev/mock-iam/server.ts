/**
 * Local fake of the edge in front of IAM + Platform.
 *   npm run dev:mock-iam      (port 8082)
 * The portal's dev server proxies the IAM/Platform paths here, so the browser
 * sees one origin, exactly as it will behind the real edge.
 */
import { createServer } from 'node:http';
import { createMockEdge, OWNERS, PASSWORD, TOTP_CODE } from './handler';
import { attachMonitorSocket } from './monitor-socket';

const port = Number(process.env.MOCK_IAM_PORT ?? 8082);
const edge = createMockEdge({ history: process.env.MOCK_HISTORY !== '0' });

const server = createServer(async (req, res) => {
	const chunks: Buffer[] = [];
	for await (const chunk of req) chunks.push(chunk as Buffer);
	const url = new URL(req.url ?? '/', 'http://mock');

	const out = edge.handle({
		method: req.method ?? 'GET',
		path: url.pathname,
		query: url.search.replace(/^\?/, ''),
		contentType: req.headers['content-type'],
		cookie: req.headers.cookie,
		idempotencyKey: String(req.headers['idempotency-key'] ?? '') || undefined, // step1
		body: Buffer.concat(chunks).toString()
	});

	res.setHeader('Cache-Control', 'no-store');
	for (const [name, value] of Object.entries(out.headers ?? {})) res.setHeader(name, value);
	if (out.json === undefined) {
		res.writeHead(out.status).end();
		return;
	}
	res.writeHead(out.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(out.json));
}).listen(port, '127.0.0.1', () => {
	console.log(`[mock-iam] listening on http://127.0.0.1:${port}`);
	for (const o of OWNERS) {
		console.log(`[mock-iam] owner ${o.phone}  password ${PASSWORD}${o.totp ? `  authenticator code ${TOTP_CODE}` : ''}`);
	}
});

attachMonitorSocket(server, edge);
