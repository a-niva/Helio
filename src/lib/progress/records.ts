import { loadValueKg } from '$lib/catalog';
import type { EffectiveSet } from '$lib/db';
import type { Equipment, SetResult } from '$lib/domain';

/** Comparable strength of one set: hold time, reps, or load adjusted by reps (Epley). */
export function setScore(r: SetResult, equipment: Equipment): number {
	if (r.mode === 'isometric') return r.holdS ?? 0;
	const reps = r.reps ?? 0;
	const kg = loadValueKg(equipment, r.load);
	return kg > 0 ? kg * (1 + reps / 30) : reps;
}

export interface ExerciseRecord {
	exerciseId: string;
	sessionId: string;
	at: number;
	setEventId: string;
	score: number;
}

interface SessionBest {
	sessionId: string;
	at: number;
	best: EffectiveSet;
	score: number;
}

/** Best set of every session of one exercise, chronological. */
export function sessionBests(sets: readonly EffectiveSet[], equipment: Equipment): SessionBest[] {
	const by = new Map<string, SessionBest>();
	for (const s of sets) {
		const score = setScore(s.result, equipment);
		const cur = by.get(s.sessionId);
		if (!cur) by.set(s.sessionId, { sessionId: s.sessionId, at: s.at, best: s, score });
		else if (score > cur.score) {
			cur.best = s;
			cur.score = score;
		}
	}
	return [...by.values()].sort((a, b) => a.at - b.at);
}

/** A record is a session whose best set beats every earlier session; the first session is the baseline. */
export function findRecords(sets: readonly EffectiveSet[], equipment: Equipment): ExerciseRecord[] {
	const byEx = new Map<string, EffectiveSet[]>();
	for (const s of sets) {
		const arr = byEx.get(s.exerciseId);
		if (arr) arr.push(s);
		else byEx.set(s.exerciseId, [s]);
	}
	const out: ExerciseRecord[] = [];
	for (const [exerciseId, list] of byEx) {
		let top = -Infinity;
		for (const b of sessionBests(list, equipment)) {
			if (top > 0 && b.score > top + 1e-9)
				out.push({
					exerciseId,
					sessionId: b.sessionId,
					at: b.at,
					setEventId: b.best.eventId,
					score: b.score
				});
			top = Math.max(top, b.score);
		}
	}
	return out.sort((a, b) => a.at - b.at);
}
