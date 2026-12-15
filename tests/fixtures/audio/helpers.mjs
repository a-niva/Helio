// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
// Node-side helpers for tests/e2e/voice-vosk.spec.ts (kept in .mjs: the project has no Node typings).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const AUDIO = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(AUDIO, '..', '..', '..');
export const MODEL = resolve(ROOT, 'static/models/vosk-model-small-fr.tar.gz');

export const modelPresent = () => existsSync(MODEL);
export const wavPath = (/** @type {string} */ name) => resolve(AUDIO, name);

/** @returns {boolean} false when the WAV files cannot be produced here. */
export function ensureFixtures() {
	if (existsSync(resolve(AUDIO, 'count-slow.wav'))) return true;
	return (
		spawnSync(process.execPath, [resolve(AUDIO, 'generate.mjs')], { stdio: 'ignore' }).status === 0
	);
}

/** @param {string} wav @returns {{ word: string, startS: number }[]} */
export function readOnsets(wav) {
	return readFileSync(resolve(AUDIO, wav.replace('.wav', '.txt')), 'utf8')
		.trim()
		.split('\n')
		.map((l) => {
			const [word, s] = l.split(' ');
			return { word, startS: Number(s) };
		});
}

function newest(/** @type {string} */ dir) {
	let m = 0;
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = resolve(dir, e.name);
		m = Math.max(m, e.isDirectory() ? newest(p) : statSync(p).mtimeMs);
	}
	return m;
}

/** Builds if stale, then serves `build/` on a free port with our own preview (4173 may be someone else's). */
export async function startPreview() {
	const index = resolve(ROOT, 'build/index.html');
	const built = existsSync(index) ? statSync(index).mtimeMs : 0;
	if (built < Math.max(newest(resolve(ROOT, 'src')), statSync(MODEL).mtimeMs)) {
		const r = spawnSync('npm run build', { cwd: ROOT, stdio: 'ignore', shell: true });
		if (r.status !== 0) throw new Error('build failed');
	}
	const port = await new Promise((ok) => {
		const s = createServer().listen(0, () => {
			const p = /** @type {import('node:net').AddressInfo} */ (s.address()).port;
			s.close(() => ok(p));
		});
	});
	const child = spawn(
		process.execPath,
		[
			'node_modules/vite/bin/vite.js',
			'preview',
			'--port',
			String(port),
			'--strictPort',
			'--bypass-lock'
		],
		{ cwd: ROOT, stdio: 'ignore' }
	);
	const base = `http://localhost:${port}`;
	for (let i = 0; i < 120; i++) {
		if (
			await fetch(base).then(
				(r) => r.ok,
				() => false
			)
		)
			return { base, stop: () => child.kill() };
		await new Promise((r) => setTimeout(r, 500));
	}
	child.kill();
	throw new Error('preview did not start');
}
