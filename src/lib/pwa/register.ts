/** Service worker registration (workbox-window, loaded lazily so it stays out of the initial bundle). */

import { BASE_PATH } from '$lib/base';

export interface PwaHandle {
	/** Activates the waiting worker; the page reloads once it controls it. */
	applyUpdate(): void;
}

export async function registerServiceWorker(onWaiting: () => void): Promise<PwaHandle | null> {
	if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
	const { Workbox } = await import('workbox-window');
	const wb = new Workbox(`${BASE_PATH}/service-worker.js`);
	wb.addEventListener('waiting', onWaiting);
	let applying = false;
	wb.addEventListener('controlling', () => {
		if (applying) location.reload();
	});
	const reg = await wb.register();
	// A worker may already be waiting from a previous visit.
	if (reg?.waiting) onWaiting();
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') void reg?.update().catch(() => {});
	});
	return {
		applyUpdate() {
			applying = true;
			wb.messageSkipWaiting();
		}
	};
}
