import type { Load, NewEvent, ProgressionRung, SetMode } from '$lib/domain';
import { FREE_TEMPO } from '$lib/domain';
import { dayChoices } from './days';

export interface PastSet {
	load: Load;
	reps: number | null;
	holdS: number | null;
}

export interface PastExercise {
	exerciseId: string;
	mode: SetMode;
	restS: number;
	rung: ProgressionRung;
	sets: PastSet[];
}

export type PastIssue = 'bad_day' | 'no_exercise' | 'no_set' | 'no_value';

export type PastEvent = NewEvent & { at: number };

const DEFAULT_HOUR = 18;
const DEFAULT_MINUTE = 30;
/** Assumed time under the bar, added to the rest, to give the session a plausible length. */
const SET_S = 45;

export function validatePast(input: {
	day: string;
	now: number;
	exercises: readonly PastExercise[];
}): PastIssue | null {
	if (!dayChoices(input.now).some((d) => d.key === input.day)) return 'bad_day';
	if (input.exercises.length === 0) return 'no_exercise';
	for (const ex of input.exercises) {
		if (ex.sets.length === 0) return 'no_set';
		for (const s of ex.sets)
			if (!(((ex.mode === 'isometric' ? s.holdS : s.reps) ?? 0) > 0)) return 'no_value';
	}
	return null;
}

export function estimatedMs(exercises: readonly PastExercise[]): number {
	return exercises.reduce((t, ex) => t + ex.sets.length * (SET_S + ex.restS), 0) * 1000;
}

/** Start and end: today ends now, another day starts at 18:30. */
function span(day: string, now: number, lengthMs: number): { start: number; end: number } {
	const choices = dayChoices(now);
	const found = choices.find((d) => d.key === day) ?? choices[0];
	if (found === choices[0]) {
		return { start: Math.max(found.at, now - lengthMs), end: now };
	}
	const d = new Date(found.at);
	d.setHours(DEFAULT_HOUR, DEFAULT_MINUTE, 0, 0);
	return { start: d.getTime(), end: d.getTime() + lengthMs };
}

/** The journal of a free session done without the app. `validatePast` must have passed. */
export function buildPastSession(input: {
	sessionId: string;
	day: string;
	now: number;
	exercises: readonly PastExercise[];
}): PastEvent[] {
	const { sessionId, exercises } = input;
	const lengthMs = estimatedMs(exercises);
	const { start, end } = span(input.day, input.now, lengthMs);
	const total = exercises.reduce((n, ex) => n + ex.sets.length, 0);

	const out: NewEvent[] = [
		{
			type: 'SessionStarted',
			payload: {
				sessionId,
				readiness: null,
				plan: {
					sessionId,
					name: 'Séance libre',
					blocks: [],
					estimatedMin: Math.round(lengthMs / 60_000),
					checks: []
				}
			}
		}
	];
	let previous: string | null = null;
	for (const [i, ex] of exercises.entries()) {
		const blockId = `x${i + 1}`;
		const iso = ex.mode === 'isometric';
		out.push({
			type: 'BlockAdded',
			payload: {
				sessionId,
				afterBlockId: previous,
				block: {
					blockId,
					exerciseId: ex.exerciseId,
					restS: ex.restS,
					supersetWith: null,
					rung: ex.rung,
					// No target range: the user had none, the coach falls back to its own.
					sets: ex.sets.map((s, index) => ({
						index,
						mode: ex.mode,
						load: s.load,
						repsMin: null,
						repsMax: null,
						plannedReps: iso ? null : s.reps,
						holdS: iso ? s.holdS : null,
						tempo: FREE_TEMPO,
						rirTarget: null,
						source: 'user',
						suggestionId: null
					}))
				}
			}
		});
		previous = blockId;
		for (const [setIndex, s] of ex.sets.entries())
			out.push({
				type: 'SetLogged',
				payload: {
					sessionId,
					blockId,
					exerciseId: ex.exerciseId,
					setIndex,
					result: {
						mode: ex.mode,
						load: s.load,
						reps: iso ? null : s.reps,
						holdS: iso ? s.holdS : null,
						rir: null,
						tempo: FREE_TEMPO,
						side: 'both'
					},
					channel: 'tap',
					voiceFilled: []
				}
			});
	}
	out.push({ type: 'SessionEnded', payload: { sessionId, feeling: null } });

	// Sets are spread over the session; every event gets its own millisecond.
	const step = (end - start) / Math.max(1, total);
	let done = 0;
	let last = start - 1;
	return out.map((e, i) => {
		if (e.type === 'SetLogged') done++;
		const ideal = e.type === 'SessionEnded' ? end : Math.round(start + done * step);
		// Room is kept for the events still to come, so that the last one lands on `end`.
		last = Math.max(last + 1, Math.min(ideal, end - (out.length - 1 - i)));
		return { ...e, at: last };
	});
}
