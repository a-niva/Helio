/* Tiny IndexedDB key-value store shared by the page and the service worker ("helio-notify").
   Deliberately not Dexie: the worker must stay small. */
import type { ReminderPlan, ShownReminder } from '../domain/ext-l8';

const DB = 'helio-notify';
const STORE = 'kv';

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB, 1);
		req.onupgradeneeded = () => req.result.createObjectStore(STORE);
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

async function get<T>(key: string): Promise<T | null> {
	const db = await open();
	try {
		return await new Promise<T | null>((resolve, reject) => {
			const req = db.transaction(STORE).objectStore(STORE).get(key);
			req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
			req.onerror = () => reject(req.error);
		});
	} finally {
		db.close();
	}
}

async function put(key: string, value: unknown): Promise<void> {
	const db = await open();
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE, 'readwrite');
			tx.objectStore(STORE).put(value, key);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}

export const readPlan = () => get<ReminderPlan>('plan');
export const writePlan = (plan: ReminderPlan) => put('plan', plan);
export const readShown = async () => (await get<ShownReminder[]>('shown')) ?? [];
/** Keeps the last 30 entries: enough for the streak, bounded. */
export async function noteShown(entry: ShownReminder): Promise<void> {
	await put('shown', [...(await readShown()), entry].slice(-30));
}
