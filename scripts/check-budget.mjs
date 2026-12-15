// Measures the gzip size of the JavaScript loaded by "/" on a first visit (build/ must exist) and fails above the budget.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const BUDGET_KB = 150;
const root = resolve(fileURLToPath(import.meta.url), '..', '..', 'build');
if (!existsSync(join(root, 'index.html'))) {
	console.error('build/ not found: run "npm run build" first.');
	process.exit(2);
}
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };

const server = createServer((req, res) => {
	const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
	let file = join(root, path);
	if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile())
		file = join(root, 'index.html');
	res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
	res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ serviceWorkers: 'block' });
const page = await context.newPage();
const files = new Map();
page.on('response', async (r) => {
	if (!/\.js(\?|$)/.test(r.url())) return;
	const body = await r.body().catch(() => null);
	if (body) files.set(r.url().replace(base, ''), gzipSync(body).length);
});
await page.goto(base + '/');
await page.waitForLoadState('networkidle');
await page.waitForTimeout(500);
await browser.close();
server.close();

const rows = [...files].sort((a, b) => b[1] - a[1]);
const total = rows.reduce((n, [, s]) => n + s, 0) / 1024;
for (const [f, s] of rows.slice(0, 8)) console.log(`${(s / 1024).toFixed(1).padStart(7)} Ko  ${f}`);
console.log(
	`Initial JS (gzip): ${total.toFixed(1)} Ko in ${rows.length} files (budget ${BUDGET_KB} Ko)`
);
if (total > BUDGET_KB) {
	console.error('Over budget.');
	process.exit(1);
}
