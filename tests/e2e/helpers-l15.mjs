/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { createServer } from 'node:http';

/**
 * Proxy in front of the preview server whose service-worker.js can be made different on demand,
 * so that the browser finds "a new version" (interception by Playwright does not reach update checks).
 */
export async function updatableOrigin(upstream) {
	let version = 1;
	const server = createServer((req, res) => {
		void (async () => {
			const r = await fetch(upstream + (req.url ?? '/'));
			let body = Buffer.from(await r.arrayBuffer());
			if (req.url?.startsWith('/service-worker.js'))
				body = Buffer.concat([body, Buffer.from(`\n// v${version}`)]);
			res.writeHead(r.status, {
				'content-type': r.headers.get('content-type') ?? 'application/octet-stream',
				'cache-control': 'no-store'
			});
			res.end(body);
		})();
	});
	await new Promise((r) => server.listen(0, r));
	const origin = `http://localhost:${server.address().port}`;
	return { origin, publish: () => void version++, close: () => server.close() };
}
