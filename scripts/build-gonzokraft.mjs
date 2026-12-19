// Production build for https://gonzokraft.com/helio: base path /helio, Apache .htaccess copied into build-gonzokraft/ (kept apart from build/, which e2e rebuilds).
// Usage: node scripts/build-gonzokraft.mjs   (run "npm run voice:model" once before, for the voice model)
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';

const OUT = 'build-gonzokraft';
const env = { ...process.env, BASE_PATH: '/helio', BUILD_DIR: OUT };
const r = spawnSync('npx vite build', { stdio: 'inherit', env, shell: true });
if (r.status !== 0) process.exit(r.status ?? 1);

copyFileSync('deploy/apache/.htaccess', `${OUT}/.htaccess`);
if (!existsSync(`${OUT}/models/vosk-model-small-fr.tar.gz`))
	console.warn('\n[!] Voice model missing from models/: run "npm run voice:model" then rebuild.');
console.log(`\n${OUT}/ ready: upload its contents to /home/gonzoko/gonzokraft/helio/`);
