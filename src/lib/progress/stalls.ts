import { exerciseById } from '$lib/catalog';
import type { EffectiveSet } from '$lib/db';
import type { Equipment } from '$lib/domain';
import { sessionBests } from './records';

const WEEK_MS = 7 * 86_400_000;
/** A flat spell needs at least this many sessions and weeks to be worth a badge. */
export const STABLE_MIN_SESSIONS = 3;
export const STABLE_MIN_WEEKS = 3;

export interface StallRow {
	exerciseId: string;
	name: string;
	unit: string;
	/** Session values of the period, chronological (sparkline). */
	values: number[];
	/** Weekly change in % of the mean over the period, null with fewer than two sessions. */
	weeklyPct: number | null;
	/** Whole weeks the value has not moved, null when it is not flat or the spell is too short. */
	stableWeeks: number | null;
}

/** Weeks since the value last left a ±2 % band around the latest one; null when too short. */
export function stableSince(points: readonly { at: number; y: number }[]): number | null {
	if (points.length < STABLE_MIN_SESSIONS) return null;
	const last = points[points.length - 1];
	const tol = Math.max(Math.abs(last.y) * 0.02, 0.05);
	let i = points.length - 1;
	while (i > 0 && Math.abs(points[i - 1].y - last.y) <= tol) i--;
	const run = points.length - i;
	const weeks = Math.floor((last.at - points[i].at) / WEEK_MS);
	return run >= STABLE_MIN_SESSIONS && weeks >= STABLE_MIN_WEEKS ? weeks : null;
}

/** Least-squares slope per week, as a percentage of the mean; null without two distinct dates. */
export function weeklyPercent(points: readonly { at: number; y: number }[]): number | null {
	const n = points.length;
	if (n < 2) return null;
	const mx = points.reduce((s, p) => s + p.at, 0) / n;
	const my = points.reduce((s, p) => s + p.y, 0) / n;
	let num = 0;
	let den = 0;
	for (const p of points) {
		num += (p.at - mx) * (p.y - my);
		den += (p.at - mx) ** 2;
	}
	if (den === 0 || my === 0) return null;
	return Math.round(((num / den) * WEEK_MS * 1000) / my) / 10;
}

/**
 * Exercises practised in the period, the ones that stall first: weekly change ascending (declines,
 * then flat, then rising); exercises with a single session come last.
 */
export function stallRows(
	sets: readonly EffectiveSet[],
	equipment: Equipment,
	since: number
): StallRow[] {
	const by = new Map<string, EffectiveSet[]>();
	for (const s of sets) {
		const arr = by.get(s.exerciseId);
		if (arr) arr.push(s);
		else by.set(s.exerciseId, [s]);
	}
	const rows: StallRow[] = [];
	for (const [exerciseId, list] of by) {
		const ex = exerciseById(exerciseId);
		const kind = ex?.mode === 'isometric' ? 'hold' : ex?.mode === 'bodyweight_reps' ? 'reps' : 'kg';
		const all = sessionBests(list, equipment).map((b) => ({
			at: b.at,
			y:
				kind === 'hold'
					? (b.best.result.holdS ?? 0)
					: kind === 'reps'
						? (b.best.result.reps ?? 0)
						: Math.round(b.score * 10) / 10
		}));
		const inPeriod = all.filter((p) => p.at >= since);
		if (inPeriod.length === 0) continue;
		rows.push({
			exerciseId,
			name: ex?.name ?? exerciseId,
			unit: kind === 'hold' ? 's' : kind,
			values: inPeriod.map((p) => p.y),
			weeklyPct: weeklyPercent(inPeriod),
			stableWeeks: stableSince(all)
		});
	}
	return rows.sort((a, b) => {
		if ((a.weeklyPct === null) !== (b.weeklyPct === null)) return a.weeklyPct === null ? 1 : -1;
		return (
			(a.weeklyPct ?? 0) - (b.weeklyPct ?? 0) ||
			(b.stableWeeks ?? 0) - (a.stableWeeks ?? 0) ||
			a.name.localeCompare(b.name, 'fr')
		);
	});
}
