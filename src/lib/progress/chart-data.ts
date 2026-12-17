import type { EffectiveSet } from '$lib/db';
import type { Equipment } from '$lib/domain';
import type { ChartProPoint } from '$lib/ui/chart';
import { formatNumber } from '$lib/ui/format';
import { startOfDay } from './calendar';
import { summarizeSets } from './history';
import { answerFor, type ExerciseSeries } from './series';

const NBSP = ' ';
const MINUS = '−';

/** "22 kg × 13 · 12 · 11 · 2 en réserve" for every session of the sets. */
export function sessionDetails(
	sets: readonly EffectiveSet[],
	equipment: Equipment
): Map<string, string> {
	const by = new Map<string, EffectiveSet[]>();
	for (const s of sets) {
		const arr = by.get(s.sessionId);
		if (arr) arr.push(s);
		else by.set(s.sessionId, [s]);
	}
	const out = new Map<string, string>();
	for (const [id, list] of by) {
		const sorted = [...list].sort((a, b) => a.setIndex - b.setIndex || a.at - b.at);
		let text = summarizeSets(sorted, equipment);
		const rir = sorted[sorted.length - 1].result.rir;
		if (rir !== null) text += ` · ${rir >= 4 ? '4+' : rir}${NBSP}en réserve`;
		out.set(id, text);
	}
	return out;
}

/** Points of ChartPro for an exercise series, with the sets of each session as detail. */
export function seriesChartPoints(
	series: Pick<ExerciseSeries, 'points'>,
	details: ReadonlyMap<string, string>,
	coachByDay: ReadonlyMap<number, string> = new Map()
): ChartProPoint[] {
	return series.points.map((p) => ({
		id: p.sessionId,
		at: p.at,
		y: p.y,
		low: p.low,
		high: p.high,
		record: p.record,
		date: p.label,
		detail: details.get(p.sessionId),
		coach: coachByDay.get(startOfDay(p.at))
	}));
}

/** The series restricted to points since `since`, with its answer recomputed. */
export function seriesSince(series: ExerciseSeries, since: number): ExerciseSeries {
	const points = series.points.filter((p) => p.at >= since);
	const s = { ...series, points };
	return { ...s, answer: answerFor(s) };
}

/** "+6 kg", "−2 reps", "20 kg" (one point or stable): the figure of the progression card. */
export function seriesFigure(points: readonly { y: number }[], unit: string): string {
	if (points.length === 0) return '—';
	const last = points[points.length - 1].y;
	if (points.length < 2) return `${formatNumber(last)}${NBSP}${unit}`;
	const d = Math.round((last - points[0].y) * 10) / 10;
	if (Math.abs(d) < 0.05) return `${formatNumber(last)}${NBSP}${unit}`;
	return `${d > 0 ? '+' : MINUS}${formatNumber(Math.abs(d))}${NBSP}${unit}`;
}

/** Number of distinct sessions among the sets. */
export function sessionCountOf(sets: readonly Pick<EffectiveSet, 'sessionId'>[]): number {
	return new Set(sets.map((s) => s.sessionId)).size;
}

/** Sessions holding a record of the exercise. */
export function recordSessionsOf(
	records: readonly { exerciseId: string; sessionId: string }[],
	exerciseId: string
): ReadonlySet<string> {
	return new Set(records.filter((r) => r.exerciseId === exerciseId).map((r) => r.sessionId));
}
