/** The answer to the mic question, shared by the session, Réglages and the voice test. */

export type MicPermission = 'unknown' | 'granted' | 'later' | 'denied';
/** What the mic really does: listens when asked, not asked for, or refused by the browser. */
export type MicStatus = 'on' | 'off' | 'blocked';

export const MIC_KEY = 'helio.mic';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type GetStream = () => Promise<{ getTracks(): { stop(): void }[] }>;

export function readMic(store?: Store): MicPermission {
	try {
		const v = (store ?? localStorage).getItem(MIC_KEY);
		return v === 'granted' || v === 'later' || v === 'denied' ? v : 'unknown';
	} catch {
		return 'unknown';
	}
}

export function writeMic(mic: MicPermission, store?: Store): void {
	try {
		if (mic === 'unknown') (store ?? localStorage).removeItem(MIC_KEY);
		else (store ?? localStorage).setItem(MIC_KEY, mic);
	} catch {
		// private mode: the choice lives for this page only
	}
}

export function clearMic(store?: Store): void {
	writeMic('unknown', store);
}

/** The system prompt. Without `getUserMedia`, the engine will ask by itself. */
export async function requestMic(getStream?: GetStream): Promise<'granted' | 'denied'> {
	const media = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
	const ask =
		getStream ?? (media?.getUserMedia ? () => media.getUserMedia({ audio: true }) : undefined);
	if (!ask) return 'granted';
	try {
		const stream = await ask();
		for (const t of stream.getTracks()) t.stop();
		return 'granted';
	} catch {
		return 'denied';
	}
}

/** The browser's own answer; null where the Permissions API cannot tell. */
export async function browserMicState(): Promise<PermissionState | null> {
	try {
		const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
		return status.state;
	} catch {
		return null;
	}
}

export function micStatus(stored: MicPermission, browser: PermissionState | null): MicStatus {
	if (browser === 'denied' || (stored === 'denied' && browser === null)) return 'blocked';
	return stored === 'granted' ? 'on' : 'off';
}
