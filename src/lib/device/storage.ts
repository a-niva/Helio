export async function requestPersistentStorage(): Promise<boolean> {
	try {
		if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
		if (navigator.storage.persisted && (await navigator.storage.persisted())) return true;
		return await navigator.storage.persist();
	} catch {
		return false;
	}
}
