import { describe, expect, it } from 'vitest';
import type { VoiceLogEntry } from '$lib/domain/voice';
import { createVoiceLog, readPersistedVoiceLog } from '$lib/voice/log';

function memory() {
	const m = new Map<string, string>();
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
		removeItem: (k: string) => void m.delete(k)
	};
}

const entry = (i: number) =>
	({ at: i, kind: 'partial', text: `t${i}` }) as unknown as VoiceLogEntry;

describe('persisted voice log (L17)', () => {
	it('keeps the entries across instances, bounded by the capacity', () => {
		const storage = memory();
		const a = createVoiceLog({ persistKey: 'k', storage, capacity: 3 });
		for (let i = 0; i < 5; i++) a.add(entry(i));
		const b = createVoiceLog({ persistKey: 'k', storage, capacity: 3 });
		expect(b.entries().map((e) => (e as unknown as { at: number }).at)).toEqual([2, 3, 4]);
		expect(readPersistedVoiceLog('k', storage)).toHaveLength(3);
		b.clear();
		expect(readPersistedVoiceLog('k', storage)).toEqual([]);
	});

	it('stores nothing when disabled and survives unreadable data', () => {
		const storage = memory();
		const off = createVoiceLog({ enabled: false, persistKey: 'k', storage });
		off.add(entry(1));
		expect(readPersistedVoiceLog('k', storage)).toEqual([]);
		storage.setItem('k', '{not json');
		expect(createVoiceLog({ persistKey: 'k', storage }).entries()).toEqual([]);
	});

	it('stays in memory only without a key', () => {
		const storage = memory();
		const log = createVoiceLog({ storage });
		log.add(entry(1));
		expect(log.entries()).toHaveLength(1);
		expect(readPersistedVoiceLog('k', storage)).toEqual([]);
	});
});
