/** Device capabilities. See spec/05-appareil.md. */

export type Posture = 'hand' | 'posed';

export interface PostureSource {
	/** Returns an unsubscribe function. Emits only on change. */
	subscribe(cb: (p: Posture) => void): () => void;
	/** Suppress changes for `ms` (used after a tap). */
	lock(ms: number): void;
}

export interface WakeLockControl {
	acquire(): Promise<void>;
	release(): Promise<void>;
	readonly held: boolean;
}

export type SoundId =
	| 'keyword'
	| 'set_done'
	| 'not_understood'
	| 'rest_tick'
	| 'rest_end'
	| 'hold_tick'
	| 'hold_end'
	| 'record'
	| 'cancel';

export interface SoundPlayer {
	play(id: SoundId): void;
}

export type HapticPattern = 'tap' | 'validate' | 'rest_end' | 'record';

export interface Haptics {
	pulse(p: HapticPattern): void;
}

export interface Speaker {
	/** Short French announcement (< 3 s). Resolves when finished. */
	say(text: string): Promise<void>;
	readonly speaking: boolean;
}
