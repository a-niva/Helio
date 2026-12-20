import type { Journal } from '../journal';
import { DAY_MS, median } from '../util';

export interface Habits {
	/** Sessions started per weekday (0 = Monday). */
	weekdays: number[];
	typicalHour: number | null;
	typicalMin: number | null;
	/** Sessions per week over the last three weeks. */
	realPerWeek: number;
}

export function habits(j: Journal, now: number): Habits {
	const weekdays = [0, 0, 0, 0, 0, 0, 0];
	const hours: number[] = [];
	const durations: number[] = [];
	let recent = 0;
	for (const s of j.sessions.values()) {
		const day = Math.floor(s.startedAt / DAY_MS);
		weekdays[(day + 3) % 7]++;
		hours.push(new Date(s.startedAt).getUTCHours());
		if (s.endedAt && !s.abandoned) durations.push((s.endedAt - s.startedAt) / 60000);
		if (now - s.startedAt < 21 * DAY_MS && s.startedAt <= now) recent++;
	}
	return {
		weekdays,
		typicalHour: hours.length ? median(hours) : null,
		typicalMin: durations.length ? Math.round(median(durations.slice(-8))) : null,
		realPerWeek: recent / 3
	};
}

/** Block ids written by the exercise picker (`x3`, and its copies `x3+1`). */
const PICKED_BLOCK = /^x\d+(\+\d+)?$/;
/** Extra affinity for an exercise picked freely and done, on top of the plain "done" one. */
export const PICKED_BONUS = 0.15;

/**
 * Affinity per exercise in [-1, 1] from what was done, swapped or skipped,
 * starting from `prior` (preferences declared at onboarding).
 */
export function affinities(
	j: Journal,
	prior: ReadonlyMap<string, number> = new Map()
): Map<string, number> {
	const out = new Map<string, number>(prior);
	const add = (id: string, v: number) => out.set(id, (out.get(id) ?? 0) + v);
	const seen = new Set<string>();
	for (const s of j.sets) {
		const k = s.sessionId + s.exerciseId;
		if (seen.has(k)) continue;
		seen.add(k);
		add(s.exerciseId, 0.15);
		// Picked freely in the exercise picker (blocks `x<n>`, SEANCE-LIBRE.md §6.4) and done.
		if (PICKED_BLOCK.test(s.blockId)) add(s.exerciseId, PICKED_BONUS);
	}
	for (const w of j.swaps) {
		const weight = w.reason === 'pain' || w.reason === 'no_equipment' ? 0.1 : 0.4;
		add(w.exerciseId, -weight);
		if (w.toId) add(w.toId, 0.2);
	}
	for (const [k, v] of out) out.set(k, Math.max(-1, Math.min(1, v)));
	return out;
}
