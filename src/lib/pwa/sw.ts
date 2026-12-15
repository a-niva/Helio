/* Service worker (Workbox, injectManifest). Precaches the whole app shell; the Vosk model is NOT
   handled here: src/lib/voice/model.ts downloads it on first use into its own cache ("helio-models"). */
import {
	cleanupOutdatedCaches,
	createHandlerBoundToURL,
	precacheAndRoute
} from '@vite-pwa/workbox-swkit/precaching';
import { NavigationRoute, registerRoute } from '@vite-pwa/workbox-swkit/routing';
import { CacheFirst } from '@vite-pwa/workbox-swkit/strategies';

declare const location: { origin: string };
declare const self: {
	__WB_MANIFEST: { url: string; revision: string | null }[];
	skipWaiting(): Promise<void>;
	clients: { claim(): Promise<void> };
	addEventListener(type: 'message', cb: (e: { data?: { type?: string } }) => void): void;
	addEventListener(
		type: 'activate',
		cb: (e: { waitUntil(p: Promise<unknown>): void }) => void
	): void;
};

cleanupOutdatedCaches();
// The shell is precached under "/" (every static host answers it; `vite preview` does not serve /index.html).
precacheAndRoute(self.__WB_MANIFEST.map((e) => (e.url === 'index.html' ? { ...e, url: '/' } : e)));

// Versioned chunks too big for the precache (the Vosk runtime): cached on first use, then served offline.
registerRoute(
	({ url }) => url.origin === location.origin && url.pathname.startsWith('/_app/immutable/'),
	new CacheFirst({ cacheName: 'helio-runtime' })
);

// SPA: every navigation is answered by the cached shell, except the model archive and the worker itself.
registerRoute(
	new NavigationRoute(createHandlerBoundToURL('/'), {
		denylist: [/^\/models\//, /^\/service-worker\.js$/]
	})
);

// An update waits until the user accepts it (src/lib/pwa), never in the middle of a session.
self.addEventListener('message', (e) => {
	if (e.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});

// First install: control the open page right away so that it works offline without a reload.
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
