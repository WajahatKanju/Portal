// DEV ONLY. Stands in for Messaging: sends nothing, prints each message to its log.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

createServer(async (req, res) => {
	let raw = '';
	for await (const chunk of req) raw += chunk;
	if (req.method !== 'POST' || req.url !== '/v1/messages') return res.writeHead(404).end();

	console.log(`\n=== message ${new Date().toLocaleTimeString()} ===`);
	try {
		for (const [name, value] of Object.entries(JSON.parse(raw))) console.log(`${name}: ${value}`);
	} catch {
		console.log(raw);
	}
	const id = randomUUID();
	res.writeHead(202, { 'Content-Type': 'application/json' });
	res.end(JSON.stringify({ id, job_id: id, status: 'queued' }));
}).listen(8083, '127.0.0.1', () => console.log('dev messaging on 127.0.0.1:8083'));
