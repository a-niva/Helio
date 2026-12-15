import type { VoiceLogEntry } from '$lib/domain/voice';

export const VOICE_LOG_CAPACITY = 200;
/** localStorage key of the persisted voice log (kept across reloads, exportable for the phone acceptance, L17). */
export const VOICE_LOG_KEY = 'helio.voice-log';

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): KV | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
}

/** Entries persisted under `key` (oldest first), [] when none or unreadable. */
export function readPersistedVoiceLog(
	key = VOICE_LOG_KEY,
	storage: KV | null = defaultStorage()
): VoiceLogEntry[] {
	try {
		const raw = storage?.getItem(key);
		const v: unknown = raw ? JSON.parse(raw) : [];
		return Array.isArray(v) ? (v as VoiceLogEntry[]) : [];
	} catch {
		return [];
	}
}

export interface VoiceLog {
	enabled: boolean;
	add(entry: VoiceLogEntry): void;
	/** Oldest first. */
	entries(): VoiceLogEntry[];
	clear(): void;
	subscribe(cb: (entries: VoiceLogEntry[]) => void): () => void;
}

/** Circular journal of the last `capacity` voice events. Disabled = nothing is stored. */
export function createVoiceLog(
	opts: {
		enabled?: boolean;
		capacity?: number;
		/** Persist the entries under this localStorage key. */
		persistKey?: string;
		storage?: KV | null;
	} = {}
): VoiceLog {
	const capacity = opts.capacity ?? VOICE_LOG_CAPACITY;
	const storage = opts.persistKey
		? opts.storage === undefined
			? defaultStorage()
			: opts.storage
		: null;
	let items: VoiceLogEntry[] = opts.persistKey
		? readPersistedVoiceLog(opts.persistKey, storage).slice(-capacity)
		: [];
	const save = () => {
		if (!storage || !opts.persistKey) return;
		try {
			storage.setItem(opts.persistKey, JSON.stringify(items));
		} catch {
			// quota or private mode: the in-memory log keeps working
		}
	};
	const subs = new Set<(e: VoiceLogEntry[]) => void>();
	const emit = () => {
		const snap = items.slice();
		for (const cb of [...subs]) cb(snap);
	};
	return {
		enabled: opts.enabled ?? true,
		add(entry) {
			if (!this.enabled) return;
			items.push(entry);
			if (items.length > capacity) items = items.slice(items.length - capacity);
			save();
			emit();
		},
		entries: () => items.slice(),
		clear() {
			items = [];
			save();
			emit();
		},
		subscribe(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		}
	};
}
