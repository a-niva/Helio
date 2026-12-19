/* Page side: permission, display and Periodic Background Sync registration. */
import { BASE_PATH } from '$lib/base';
import type { NotifText } from './policy';

export type NotifTag = 'rest' | 'paused' | 'reminder';

export const SYNC_TAG = 'helio-reminder';
export const SYNC_MIN_INTERVAL_MS = 6 * 3600 * 1000;

interface PeriodicSyncManager {
	register(tag: string, opts: { minInterval: number }): Promise<void>;
	unregister(tag: string): Promise<void>;
}
type PeriodicReg = ServiceWorkerRegistration & { periodicSync?: PeriodicSyncManager };

export function notificationsSupported(): boolean {
	return (
		typeof Notification !== 'undefined' &&
		typeof navigator !== 'undefined' &&
		'serviceWorker' in navigator
	);
}

export function permission(): NotificationPermission | 'unsupported' {
	return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

/** Periodic Background Sync exists (Chrome Android, installed app). */
export function periodicSyncSupported(): boolean {
	return (
		typeof ServiceWorkerRegistration !== 'undefined' &&
		'periodicSync' in ServiceWorkerRegistration.prototype
	);
}

/** Only ever called from the tap on « Autoriser ». */
export async function requestPermission(): Promise<NotificationPermission> {
	if (typeof Notification === 'undefined') return 'denied';
	try {
		return await Notification.requestPermission();
	} catch {
		return 'denied';
	}
}

async function registration(): Promise<PeriodicReg | null> {
	if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
	try {
		return (await navigator.serviceWorker.ready) as PeriodicReg;
	} catch {
		return null;
	}
}

export async function show(tag: NotifTag, text: NotifText, url: string): Promise<boolean> {
	if (permission() !== 'granted') return false;
	const reg = await registration();
	if (!reg) return false;
	try {
		await reg.showNotification(text.title, {
			body: text.body,
			tag,
			icon: `${BASE_PATH}/icons/icon-192.png`,
			badge: `${BASE_PATH}/icons/icon-192.png`,
			data: { url: BASE_PATH + url },
			renotify: false
		} as NotificationOptions);
		return true;
	} catch {
		return false;
	}
}

export async function close(...tags: NotifTag[]): Promise<void> {
	const reg = await registration();
	if (!reg) return;
	try {
		for (const tag of tags) for (const n of await reg.getNotifications({ tag })) n.close();
	} catch {
		// nothing to close
	}
}

export async function setPeriodicSync(on: boolean): Promise<void> {
	const reg = await registration();
	const ps = reg?.periodicSync;
	if (!ps) return;
	try {
		if (on) await ps.register(SYNC_TAG, { minInterval: SYNC_MIN_INTERVAL_MS });
		else await ps.unregister(SYNC_TAG);
	} catch {
		// refused by the browser: the plan stays, nothing fires
	}
}
