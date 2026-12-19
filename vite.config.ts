import { sveltekit } from '@sveltejs/kit/vite';
import { LegacySvelteKitPWA } from '@vite-pwa/sveltekit/legacy';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';
import svelteConfig from './svelte.config.js';

export default defineConfig({
	define: {
		// Same value as paths.base in svelte.config.js (see src/lib/base.ts).
		__BASE_PATH__: JSON.stringify(svelteConfig.kit?.paths?.base ?? '')
	},
	plugins: [
		sveltekit(),
		svelteTesting(),
		LegacySvelteKitPWA({
			strategies: 'buildSW',
			// The Vosk model is cached on first use by src/lib/voice/model.ts (cache "helio-models").
			buildSW: {
				swSrc: 'src/lib/pwa/sw.ts',
				globIgnores: ['**/models/**', '**/*.tar.gz'],
				globPatterns: ['client/**/*.{js,css,png,svg,webmanifest,woff2}', 'prerendered/**/*.html'],
				globStrict: false
			},
			// The Vosk runtime chunk (~5.5 MB, wasm inlined) stays out of the precache: sw.ts caches it on first use.
			maximumFileSizeToCacheInBytes: 1024 * 1024,
			throwMaximumFileSizeToCacheInBytes: false,
			filename: 'service-worker.js',
			// The update is offered by src/lib/pwa (never during a session): no automatic skipWaiting.
			registerType: 'prompt',
			injectRegister: false,
			// static/manifest.webmanifest is hand-written and linked from app.html.
			manifest: false,
			kit: { adapterFallback: 'index.html', spa: true }
		})
	],
	test: {
		environment: 'node',
		include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts']
	}
});
