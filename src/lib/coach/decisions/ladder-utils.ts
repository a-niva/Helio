import type { Load, ProgressionRung } from '../../domain';
import type { EffSet, ExSession } from '../journal';
import type { RepRange } from '../env';

export const LADDER: ProgressionRung[] = ['reps', 'tempo', 'pause', 'variant', 'unilateral'];

export function loadKey(l: Load): string {
	return JSON.stringify(l);
}

/** Most frequent load of a session; ties go to the heavier one. */
export function modalLoad(se: ExSession, kg: (l: Load) => number): Load {
	const counts = new Map<string, { l: Load; n: number }>();
	for (const s of se.sets) {
		const k = loadKey(s.result.load);
		const e = counts.get(k);
		if (e) e.n++;
		else counts.set(k, { l: s.result.load, n: 1 });
	}
	let best: { l: Load; n: number } | null = null;
	for (const e of counts.values())
		if (!best || e.n > best.n || (e.n === best.n && kg(e.l) > kg(best.l))) best = e;
	return best ? best.l : se.sets[0].result.load;
}

/** Index of the largest achievable load not above `load`. */
export function idxOf(loads: readonly Load[], load: Load, kg: (l: Load) => number): number {
	const v = kg(load);
	let idx = 0;
	for (let i = 0; i < loads.length; i++) if (kg(loads[i]) <= v + 1e-9) idx = i;
	return idx;
}

export interface SessionStats {
	minReps: number;
	plannedMin: number;
	plannedMax: number;
	top: boolean;
	anyFailed: boolean;
	severe: boolean;
	plannedHold: number | null;
}

export function statsOf(se: ExSession, range: RepRange): SessionStats {
	const reps = se.sets.map((s) => s.result.reps ?? 0);
	const minReps = reps.length ? Math.min(...reps) : 0;
	const p0 = se.sets[0].planned;
	const plannedMin = p0?.repsMin ?? range.min;
	const plannedMax = p0?.repsMax ?? range.max;
	const top = se.sets.every((s) => qualifies(s, s.planned?.repsMax ?? plannedMax));
	const failed = se.sets.filter((s) => (s.result.reps ?? 0) < (s.planned?.repsMin ?? plannedMin));
	const severe =
		failed.filter((s) => (s.result.reps ?? 0) < (s.planned?.repsMin ?? plannedMin) - 2).length >= 2;
	return {
		minReps,
		plannedMin,
		plannedMax,
		top,
		anyFailed: failed.length > 0,
		severe,
		plannedHold: p0?.holdS ?? null
	};
}

/** Top of the range reached without going far past the target reserve. */
export function qualifies(s: EffSet, max: number): boolean {
	const target = s.planned?.rirTarget ?? 2;
	return (s.result.reps ?? 0) >= max && (s.result.rir === null || s.result.rir >= target - 1);
}

/** Rung a session counts for, or null when it was a normal progression-by-load session. */
export function rungOf(
	se: ExSession,
	atMax: (l: Load) => boolean,
	kg: (l: Load) => number
): ProgressionRung | null {
	if (se.rung && se.rung !== 'load') return se.rung === 'variant' ? 'reps' : se.rung;
	return atMax(modalLoad(se, kg)) ? 'reps' : null;
}

/** Top of the rung's own range reached (the widened cap for the reps rung). */
export function topOfRung(se: ExSession, rung: ProgressionRung, range: RepRange): boolean {
	const need = rung === 'reps' ? range.cap : undefined;
	return se.sets.every((s) => qualifies(s, need ?? s.planned?.repsMax ?? range.max));
}
