import type { VoiceLogEntry } from '$lib/domain/voice';

export const VOICE_LOG_CAPACITY = 200;

export interface VoiceLog {
	enabled: boolean;
	add(entry: VoiceLogEntry): void;
	/** Oldest first. */
	entries(): VoiceLogEntry[];
	clear(): void;
	subscribe(cb: (entries: VoiceLogEntry[]) => void): () => void;
}

/** Circular journal of the last `capacity` voice events. Disabled = nothing is stored. */
export function createVoiceLog(opts: { enabled?: boolean; capacity?: number } = {}): VoiceLog {
	const capacity = opts.capacity ?? VOICE_LOG_CAPACITY;
	let items: VoiceLogEntry[] = [];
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
			emit();
		},
		entries: () => items.slice(),
		clear() {
			items = [];
			emit();
		},
		subscribe(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		}
	};
}
