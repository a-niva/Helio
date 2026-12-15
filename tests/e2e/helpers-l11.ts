import type { Page } from '@playwright/test';

export interface StoredEvent {
	type: string;
	payload: Record<string, unknown>;
}

/** Reads the whole journal straight from IndexedDB. */
export function readEvents(page: Page): Promise<StoredEvent[]> {
	return page.evaluate(
		() =>
			new Promise<StoredEvent[]>((resolve, reject) => {
				const open = indexedDB.open('helio');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const db = open.result;
					if (!db.objectStoreNames.contains('events')) return resolve([]);
					const q = db.transaction('events').objectStore('events').getAll();
					q.onsuccess = () => resolve(q.result as StoredEvent[]);
					q.onerror = () => reject(q.error);
				};
			})
	);
}

/** Records every permission-style request made by the page (microphone, notifications). */
export async function spyPermissions(page: Page) {
	await page.addInitScript(() => {
		const w = window as unknown as { __permissionCalls: string[] };
		w.__permissionCalls = [];
		const md = navigator.mediaDevices;
		if (md) {
			const orig = md.getUserMedia?.bind(md);
			md.getUserMedia = (c) => {
				w.__permissionCalls.push('getUserMedia');
				return orig ? orig(c) : Promise.reject(new Error('unavailable'));
			};
		}
		if (typeof Notification !== 'undefined') {
			Notification.requestPermission = () => {
				w.__permissionCalls.push('notification');
				return Promise.resolve('denied');
			};
		}
	});
	return () =>
		page.evaluate(() => (window as unknown as { __permissionCalls: string[] }).__permissionCalls);
}

export function watch(page: Page) {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	void page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
	return errors;
}

/** Share sheets block headless runs: force the download fallback. */
export function noShareSheet(page: Page) {
	return page.addInitScript(() => {
		Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
	});
}

export const emptyBackup = (events: unknown[] = []) =>
	JSON.stringify({
		format: 'helio-backup',
		formatVersion: 1,
		exportedAt: Date.now(),
		appVersion: '0.0.1',
		eventCount: events.length,
		events
	});
