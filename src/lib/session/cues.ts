/*
 * Spoken cues (spec 04 § Annonces). Few, short (< 1 s), only at moments the user cannot look at
 * the screen and is not talking: never during a counted set, never over another announcement.
 * This module is pure: what to say and when. HandsFree speaks.
 */
import type { HelioEvent } from '$lib/domain';
import {
	CUE_IDS,
	CUE_KEY_PREFIX,
	DEFAULT_AUDIO_PREFS,
	SILENT_KEY,
	type AudioPrefs,
	type CueId
} from '$lib/domain/ext-cues';
import { spokenNumber } from './spoken';

const prefsCache = new WeakMap<readonly HelioEvent[], AudioPrefs>();

/** Silent mode and cue switches, from the journal (cached per journal array: it is immutable). */
export function audioPrefs(events: readonly HelioEvent[]): AudioPrefs {
	const hit = prefsCache.get(events);
	if (hit) return hit;
	const p: AudioPrefs = { silent: DEFAULT_AUDIO_PREFS.silent, cue: { ...DEFAULT_AUDIO_PREFS.cue } };
	for (const e of events) {
		if (e.type !== 'SettingChanged' || typeof e.payload.value !== 'boolean') continue;
		const key = e.payload.key;
		if (key === SILENT_KEY) p.silent = e.payload.value;
		else if (key.startsWith(CUE_KEY_PREFIX)) {
			const id = key.slice(CUE_KEY_PREFIX.length) as CueId;
			if (CUE_IDS.includes(id)) p.cue[id] = e.payload.value;
		}
	}
	prefsCache.set(events, p);
	return p;
}

/** « 10 s » before the end of a rest of at least 30 s. */
export const REST_COUNTDOWN_S = 10;
export const REST_COUNTDOWN_MIN_REST_S = 30;
/** The next exercise is said once the 10 s correction window is over, if the rest goes on. */
const NEXT_EXERCISE_AFTER_S = 12;
const NEXT_EXERCISE_MIN_LEFT_S = 15;
/** Hold marks: « Moitié » from 20 s targets, the last five seconds from 10 s targets. */
const HOLD_HALF_MIN_S = 20;
const HOLD_COUNT_MIN_S = 10;
const COUNT_WORDS = ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq'];

export interface CueState {
	paused: boolean;
	/** Rest in progress, keyed by the set it follows. */
	rest: { key: string; totalS: number; remainingS: number } | null;
	/** The set after this rest starts another exercise. */
	next: { name: string; kg: number | null } | null;
	/** Hold running, keyed by set and side. */
	hold: { key: string; elapsedS: number; targetS: number | null } | null;
	/** Change-of-side pause running, keyed by set. */
	sideSwitch: string | null;
}

export interface Cue {
	id: CueId;
	/** Unique per occurrence: a cue is said at most once. */
	key: string;
	text: string;
	/**
	 * The mic keeps listening while it is said. Only for holds: there the mic waits for « stop » or
	 * « annule », which no cue contains, so the user is never deaf at the moment they stop.
	 */
	keepMic: boolean;
}

/** The one cue due now, if any (the most time-bound first); `fired` holds the keys already said. */
export function dueCue(
	s: CueState,
	on: Readonly<Record<CueId, boolean>>,
	fired: ReadonlySet<string>
): Cue | null {
	if (s.paused) return null;
	const fresh = (c: Cue) => (fired.has(c.key) ? null : c);

	if (s.sideSwitch && on.sideSwitch) {
		const c = fresh({
			id: 'sideSwitch',
			key: `side:${s.sideSwitch}`,
			text: 'Côté droit',
			keepMic: false
		});
		if (c) return c;
	}

	if (s.hold && s.hold.targetS && on.holdMarks) {
		const { key, elapsedS, targetS } = s.hold;
		const left = Math.ceil(targetS - elapsedS);
		if (targetS >= HOLD_COUNT_MIN_S && left >= 1 && left <= COUNT_WORDS.length) {
			const c = fresh({
				id: 'holdMarks',
				key: `hold:${key}:${left}`,
				text: COUNT_WORDS[left - 1],
				keepMic: true
			});
			if (c) return c;
		}
		const half = targetS / 2;
		if (targetS >= HOLD_HALF_MIN_S && elapsedS >= half && elapsedS < half + 2) {
			const c = fresh({ id: 'holdMarks', key: `hold:${key}:half`, text: 'Moitié', keepMic: true });
			if (c) return c;
		}
	}

	if (s.rest) {
		const { key, totalS, remainingS } = s.rest;
		if (
			on.restCountdown &&
			totalS >= REST_COUNTDOWN_MIN_REST_S &&
			remainingS <= REST_COUNTDOWN_S &&
			remainingS > REST_COUNTDOWN_S - 3
		) {
			const c = fresh({
				id: 'restCountdown',
				key: `rest10:${key}`,
				text: 'Dix secondes',
				keepMic: false
			});
			if (c) return c;
		}
		if (
			on.nextExercise &&
			s.next &&
			totalS - remainingS >= NEXT_EXERCISE_AFTER_S &&
			remainingS >= NEXT_EXERCISE_MIN_LEFT_S
		) {
			const c = fresh({
				id: 'nextExercise',
				key: nextExerciseKey(key),
				text: spokenNextExercise(s.next.name, s.next.kg),
				keepMic: false
			});
			if (c) return c;
		}
	}
	return null;
}

export const nextExerciseKey = (restKey: string) => `next:${restKey}`;

/** « Ensuite : rowing, 20 kilos ». */
export function spokenNextExercise(name: string, kg: number | null): string {
	return kg === null
		? `Ensuite\u00a0: ${name}`
		: `Ensuite\u00a0: ${name}, ${spokenNumber(kg)} kilos`;
}

/** « 8, c'est noté »: said after a set counted by voice when the count was not clean. */
export function spokenConfirm(reps: number): string {
	return `${reps}, c'est noté`;
}
