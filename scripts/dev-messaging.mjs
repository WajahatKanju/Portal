// DEV ONLY. Stands in for Messaging: sends nothing, prints each message to its log.
//   POST /v1/messages          what Platform posts to (registration codes etc.), unchanged
//   /v1/owner/*                the owner surface, same routes and refusals as the real one
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

const sender = {
	id: '00000000-0000-7000-8000-00000000d3a0',
	scope: 'business',
	scope_id: null,
	phone: '+920000000000',
	provider: 'manual',
	status: 'connected'
};
const jobs = new Map();

const send = (res, status, body) => {
	res.writeHead(status, { 'Content-Type': 'application/json' });
	res.end(JSON.stringify(body));
};

const logMessage = (raw) => {
	console.log(`\n=== message ${new Date().toLocaleTimeString()} ===`);
	try {
		for (const [name, value] of Object.entries(JSON.parse(raw))) console.log(`${name}: ${value}`);
	} catch {
		console.log(raw);
	}
};

createServer(async (req, res) => {
	let raw = '';
	for await (const chunk of req) raw += chunk;
	const path = new URL(req.url ?? '/', 'http://localhost').pathname;

	// Platform's client (unchanged behaviour).
	if (req.method === 'POST' && path === '/v1/messages') {
		logMessage(raw);
		const id = randomUUID();
		return send(res, 202, { id, job_id: id, status: 'queued' });
	}

	if (req.method === 'GET' && path === '/v1/owner/senders') return send(res, 200, [sender]);

	if (req.method === 'POST' && path === '/v1/owner/messages') {
		let body;
		try {
			body = JSON.parse(raw);
		} catch {
			return send(res, 400, { error: 'invalid json' });
		}
		if (!body.shop_id) return send(res, 400, { error: 'shop_id: required' });
		if (!req.headers['idempotency-key']) return send(res, 400, { error: 'Idempotency-Key header required' });
		if ('tenant_id' in body) console.log('WARNING: portal sent tenant_id; the real Messaging ignores it');
		logMessage(raw);
		const id = randomUUID();
		jobs.set(id, { status: 'queued', category: body.category ?? '', purpose: body.purpose ?? '', recipient: body.to ?? '', attempts: 0 });
		return send(res, 201, { id, job_id: id, status: 'queued' });
	}

	const show = path.match(/^\/v1\/owner\/messages\/([^/]+)$/);
	if (req.method === 'GET' && show) {
		const job = jobs.get(decodeURIComponent(show[1]));
		return job ? send(res, 200, job) : send(res, 404, { error: 'job not found' });
	}

	res.writeHead(404).end();
}).listen(8083, '127.0.0.1', () => console.log('dev messaging on 127.0.0.1:8083'));
