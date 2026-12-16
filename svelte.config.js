import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({ fallback: 'index.html' }),
		// Absolute asset paths: the fallback page also boots on nested routes (/progres/detail) on reload.
		paths: { relative: false }
	}
};

export default config;
