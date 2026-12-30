/* Service worker (Workbox, injectManifest). Precaches the whole app shell; the Vosk model is NOT
   handled here: src/lib/voice/model.ts downloads it on first use into its own cache ("helio-models"). */
import {
	cleanupOutdatedCaches,
	createHandlerBoundToURL,
	precacheAndRoute
} from '@vite-pwa/workbox-swkit/precaching';
import { NavigationRoute, registerRoute } from '@vite-pwa/workbox-swkit/routing';
import { CacheFirst } from '@vite-pwa/workbox-swkit/strategies';
import { clickTarget, pickClient, SHORT_ACTION } from '../notify/click';
import { dayKey, planDecision } from '../notify/policy';
import { noteShown, readPlan, readShown } from '../notify/store';
import { NOTIFY_STR } from '../ui/strings.fr';

declare const location: { origin: string };
interface WindowClientLike {
	url: string;
	visibilityState?: string;
	focused?: boolean;
	focus(): Promise<unknown>;
	navigate?(url: string): Promise<unknown>;
}
interface NotifLike {
	close(): void;
	data?: { url?: string };
}
declare const self: {
	registration: {
		scope: string;
		showNotification(title: string, o: Record<string, unknown>): Promise<void>;
	};
	clients: {
		matchAll(o: { type: 'window'; includeUncontrolled: boolean }): Promise<WindowClientLike[]>;
		openWindow(url: string): Promise<unknown>;
		claim(): Promise<void>;
	};
	__WB_MANIFEST: { url: string; revision: string | null }[];
	skipWaiting(): Promise<void>;
	addEventListener(
		type: 'notificationclick',
		cb: (e: {
			notification: NotifLike;
			action?: string;
			waitUntil(p: Promise<unknown>): void;
		}) => void
	): void;
	addEventListener(
		type: 'periodicsync',
		cb: (e: { tag: string; waitUntil(p: Promise<unknown>): void }) => void
	): void;
	addEventListener(type: 'message', cb: (e: { data?: { type?: string } }) => void): void;
	addEventListener(
		type: 'activate',
		cb: (e: { waitUntil(p: Promise<unknown>): void }) => void
	): void;
};

// Deployment base taken from the worker scope ("/" or "/helio/"): the worker cannot import $app/paths.
const SCOPE = new URL(self.registration.scope).pathname;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

cleanupOutdatedCaches();
// The shell is precached under the scope ("/" or "/helio/"; every static host answers it; `vite preview` does not serve /index.html).
precacheAndRoute(
	self.__WB_MANIFEST.map((e) => (e.url === 'index.html' ? { ...e, url: SCOPE } : e))
);

// Versioned chunks too big for the precache (the Vosk runtime): cached on first use, then served offline.
registerRoute(
	({ url }) => url.origin === location.origin && url.pathname.startsWith(`${SCOPE}_app/immutable/`),
	new CacheFirst({ cacheName: 'helio-runtime' })
);

// SPA: every navigation is answered by the cached shell, except the model archive and the worker itself.
registerRoute(
	new NavigationRoute(createHandlerBoundToURL(SCOPE), {
		denylist: [
			new RegExp(`^${escapeRe(SCOPE)}models/`),
			new RegExp(`^${escapeRe(SCOPE)}service-worker\\.js$`)
		]
	})
);

// An update waits until the user accepts it (src/lib/pwa), never in the middle of a session.
self.addEventListener('message', (e) => {
	if (e.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});

// First install: control the open page right away so that it works offline without a reload.
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// L8 notifications. The worker only reads the small plan written by the page (src/lib/notify/store.ts).
self.addEventListener('notificationclick', (e) => {
	e.notification.close();
	const url = clickTarget(e.action, e.notification.data?.url, SCOPE);
	e.waitUntil(
		(async () => {
			const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			const picked = pickClient(open, url);
			if (!picked) {
				await self.clients.openWindow(url);
				return;
			}
			await picked.client.focus();
			if (picked.navigate) await picked.client.navigate?.(url);
		})()
	);
});

self.addEventListener('periodicsync', (e) => {
	if (e.tag !== 'helio-reminder') return;
	e.waitUntil(
		(async () => {
			const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			if (open.some((c) => c.visibilityState === 'visible')) return;
			if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
			const now = Date.now();
			const d = planDecision(await readPlan(), await readShown(), now);
			if (!d.show) return;
			await self.registration.showNotification(d.title, {
				body: d.body,
				tag: 'reminder',
				icon: `${SCOPE}icons/icon-192.png`,
				badge: `${SCOPE}icons/icon-192.png`,
				data: { url: `${SCOPE}aujourdhui` },
				actions: [{ action: SHORT_ACTION, title: NOTIFY_STR.reminder.short }]
			});
			await noteShown({ day: dayKey(now), at: now });
		})()
	);
});
