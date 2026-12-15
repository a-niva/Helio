import type { VoiceEngine } from '$lib/domain/voice';

/** Optional capability: microphone level 0–1 (for the S22 overlay). */
export interface LevelProvider {
	getLevel(): number;
}

export function hasLevel(e: VoiceEngine): e is VoiceEngine & LevelProvider {
	return typeof (e as Partial<LevelProvider>).getLevel === 'function';
}
