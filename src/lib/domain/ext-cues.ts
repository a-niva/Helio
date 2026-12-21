/** Spoken cues during a session and the silent mode: types the frozen domain does not carry. */

/** Short spoken cues, each one switchable in Réglages. */
export type CueId = 'restCountdown' | 'nextExercise' | 'confirmTotal' | 'holdMarks' | 'sideSwitch';

export const CUE_IDS: readonly CueId[] = [
	'restCountdown',
	'nextExercise',
	'confirmTotal',
	'holdMarks',
	'sideSwitch'
];

/**
 * Stored as `SettingChanged { key: 'voice.cue.<id>', value: boolean }` and
 * `SettingChanged { key: 'feedback.silent', value: boolean }`; the last one wins.
 * `currentSettings` ignores these keys; read them with `audioPrefs` from `$lib/session/cues`.
 */
export const CUE_KEY_PREFIX = 'voice.cue.';
export const SILENT_KEY = 'feedback.silent';

export interface AudioPrefs {
	/** No sound and no voice at all (vibrations stay). */
	silent: boolean;
	cue: Record<CueId, boolean>;
}

export const DEFAULT_AUDIO_PREFS: AudioPrefs = {
	silent: false,
	cue: {
		restCountdown: true,
		nextExercise: true,
		confirmTotal: true,
		holdMarks: true,
		sideSwitch: true
	}
};
