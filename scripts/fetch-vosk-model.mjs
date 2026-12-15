// Downloads vosk-model-small-fr and repackages it as the tar.gz expected by vosk-browser.
import { spawnSync } from 'node:child_process';
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ZIP = 'https://alphacephei.com/vosk/models/vosk-model-small-fr-0.22.zip';
const root = resolve(fileURLToPath(import.meta.url), '..', '..');
const outDir = join(root, 'static', 'models');
const out = join(outDir, 'vosk-model-small-fr.tar.gz');

if (existsSync(out) && statSync(out).size > 1_000_000) {
	console.log(`Already present: ${out} (${(statSync(out).size / 1e6).toFixed(1)} MB)`);
	process.exit(0);
}

// Use the system bsdtar on Windows (Git Bash's GNU tar cannot read zip files).
const tar =
	process.platform === 'win32'
		? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
		: 'tar';
function run(args) {
	const r = spawnSync(tar, args, { stdio: 'inherit' });
	if (r.status !== 0) throw new Error(`tar ${args.join(' ')} failed`);
}

const work = mkdtempSync(join(tmpdir(), 'helio-vosk-'));
try {
	console.log(`Downloading ${URL_ZIP}`);
	const res = await fetch(URL_ZIP);
	if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
	const total = Number(res.headers.get('content-length') ?? 0);
	const chunks = [];
	let got = 0;
	let lastPct = -10;
	for await (const c of res.body) {
		chunks.push(c);
		got += c.length;
		const pct = total ? Math.floor((got / total) * 100) : 0;
		if (total && pct >= lastPct + 10) {
			lastPct = pct;
			console.log(`  ${pct}%`);
		}
	}
	const zip = join(work, 'model.zip');
	writeFileSync(zip, Buffer.concat(chunks));
	const ex = join(work, 'x');
	mkdirSync(ex);
	run(['-xf', zip, '-C', ex]);
	const dirs = readdirSync(ex).filter((d) => statSync(join(ex, d)).isDirectory());
	if (dirs.length !== 1) throw new Error(`Unexpected archive layout: ${dirs.join(', ')}`);
	if (dirs[0] !== 'model') renameSync(join(ex, dirs[0]), join(ex, 'model'));
	mkdirSync(outDir, { recursive: true });
	run(['-czf', out, '-C', ex, 'model']);
	console.log(`Wrote ${out} (${(statSync(out).size / 1e6).toFixed(1)} MB)`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
