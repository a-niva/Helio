import type { ExerciseSeries } from './series';

const WEEK_MS = 7 * 86_400_000;
const NBSP = '\u00a0';
const MINUS = '−';
/** A flat spell needs at least this many sessions and weeks to be worth a badge. */
export const STABLE_MIN_SESSIONS = 3;
export const STABLE_MIN_WEEKS = 3;

export interface StallRow {
	exerciseId: string;
	name: string;
	unit: string;
	/** Session values of the period, chronological (sparkline). */
	values: number[];
	/** Change over the period, first to last session (in the unit), null with one session. */
	delta: number | null;
	/** Same change relative to the first value, used to rank exercises of different units. */
	ratio: number | null;
	/** « +4 kg », « −2 reps », « 0 kg »; « — » with a single session. */
	figure: string;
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

/** « +4 kg » for a change expressed in the exercise's unit. */
export function deltaFigure(delta: number | null, unit: string): string {
	if (delta === null) return '—';
	const d = Math.round(delta * 10) / 10;
	const n = Math.abs(d).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
	if (d === 0) return `0${NBSP}${unit}`;
	return `${d > 0 ? '+' : MINUS}${n}${NBSP}${unit}`;
}

/**
 * Exercises practised in the period, from the same series as the cards and the chart: change over
 * the period first to last session, the ones that stall first (relative change ascending, then the
 * longest flat spell); exercises with a single session come last.
 */
export function stallRows(
	list: readonly Pick<ExerciseSeries, 'exerciseId' | 'name' | 'unit' | 'points'>[],
	since: number
): StallRow[] {
	const rows: StallRow[] = [];
	for (const s of list) {
		const inPeriod = s.points.filter((p) => p.at >= since);
		if (inPeriod.length === 0) continue;
		const first = inPeriod[0].y;
		const last = inPeriod[inPeriod.length - 1].y;
		const delta = inPeriod.length > 1 ? Math.round((last - first) * 10) / 10 : null;
		rows.push({
			exerciseId: s.exerciseId,
			name: s.name,
			unit: s.unit,
			values: inPeriod.map((p) => p.y),
			delta,
			ratio: delta === null ? null : first !== 0 ? delta / Math.abs(first) : delta,
			figure: deltaFigure(delta, s.unit),
			stableWeeks: stableSince(s.points)
		});
	}
	return rows.sort((a, b) => {
		if ((a.ratio === null) !== (b.ratio === null)) return a.ratio === null ? 1 : -1;
		return (
			(a.ratio ?? 0) - (b.ratio ?? 0) ||
			(b.stableWeeks ?? 0) - (a.stableWeeks ?? 0) ||
			a.name.localeCompare(b.name, 'fr')
		);
	});
}
