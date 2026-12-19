import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// No @types/node in this project: read process.env through globalThis.
const env =
	/** @type {{ process?: { env: Record<string, string | undefined> } }} */ (globalThis).process
		?.env ?? {};
/** @type {'' | `/${string}`} */
const base = env.BASE_PATH?.startsWith('/') ? /** @type {`/${string}`} */ (env.BASE_PATH) : '';

const out = env.BUILD_DIR || 'build';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// BUILD_DIR keeps the deploy build apart from build/, which e2e tests rebuild at root base.
		adapter: adapter({ pages: out, assets: out, fallback: 'index.html' }),
		// Absolute asset paths: the fallback page also boots on nested routes (/progres/detail) on reload.
		// BASE_PATH=/helio for gonzokraft.com/helio (scripts/build-gonzokraft.mjs); empty in dev and tests.
		paths: { relative: false, base }
	}
};

export default config;
