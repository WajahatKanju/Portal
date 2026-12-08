/**
 * Local fake of server/sync for developing and testing the portal.
 *   npm run dev:mock            (port 8081, matches the portal's default PUBLIC_SYNC_URL)
 * Like the real server it only sends CORS headers to the origins it is told about.
 */
import { createServer } from 'node:http';
import { createMock } from './handler';

const port = Number(process.env.MOCK_PORT ?? 8081);
const allowed = (
	process.env.MOCK_ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173'
).split(',');
const mock = createMock();

createServer(async (req, res) => {
	const chunks: Buffer[] = [];
	for await (const chunk of req) chunks.push(chunk as Buffer);

	const origin = req.headers.origin;
	res.setHeader('Vary', 'Origin');
	res.setHeader('Cache-Control', 'no-store');
	if (origin && allowed.includes(origin)) {
		res.setHeader('Access-Control-Allow-Origin', origin);
		res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
		res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
	}
	if (req.method === 'OPTIONS') {
		res.writeHead(204).end();
		return;
	}
	const out = mock.handle({
		method: req.method ?? 'GET',
		path: new URL(req.url ?? '/', 'http://mock').pathname,
		contentType: req.headers['content-type'],
		body: Buffer.concat(chunks).toString()
	});
	res.writeHead(out.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(out.json));
}).listen(port, () => {
	console.log(`[mock-sync] listening on http://localhost:${port}`);
	console.log(`[mock-sync] CORS allowed for: ${allowed.join(', ')}`);
});
