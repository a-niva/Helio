import { createEnv } from '$lib/coach';
import { exerciseById } from '$lib/catalog';
import type { EffectiveSet } from '$lib/db';
import type { CoachContext } from '$lib/domain';
import { formatNumber } from '$lib/ui/format';
import { formatShortDate, plural } from './dates';
import { setScore, sessionBests } from './records';

const NBSP = '\u00a0';
const DAY_MS = 86_400_000;
export const MAX_POINTS = 12;

export type SeriesKind = 'strength' | 'reps' | 'hold';

export interface SeriesPoint {
	sessionId: string;
	at: number;
	label: string;
	y: number;
	/** 80 % interval; equals y when the model has none. */
	low: number;
	high: number;
	record: boolean;
}

export interface ExerciseSeries {
	exerciseId: string;
	name: string;
	kind: SeriesKind;
	unit: string;
	points: SeriesPoint[];
	sessions: number;
	/** Weekly change of the strength filter, as a fraction (0.012 = +1.2 %). */
	weeklyChange: number | null;
	trend: 'progress' | 'stable' | 'decline' | null;
	confidence: number | null;
	answer: string;
}

export interface SeriesOptions {
	/** Sets of the exercise (corrections applied), any order. */
	sets: readonly EffectiveSet[];
	/** Sessions holding a record for this exercise. */
	recordSessions: ReadonlySet<string>;
	maxPoints?: number;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function span(from: number, to: number): string {
	const days = Math.max(1, Math.round((to - from) / DAY_MS));
	if (days < 14) return `${days}${NBSP}${plural(days, 'jour', 'jours')}`;
	const w = Math.round(days / 7);
	return `${w}${NBSP}semaines`;
}

export function answerFor(s: Pick<ExerciseSeries, 'name' | 'kind' | 'unit' | 'points'>): string {
	const { points: p, name, unit } = s;
	if (p.length < 2) return `${name}\u00a0: une seule séance pour le moment.`;
	const a = p[0];
	const b = p[p.length - 1];
	const when = span(a.at, b.at);
	const what =
		s.kind === 'strength' ? 'force estimée ' : s.kind === 'reps' ? 'meilleure série ' : '';
	if (Math.abs(b.y - a.y) < 0.05)
		return `${name}\u00a0: ${what}stable à ${formatNumber(b.y)}${NBSP}${unit} depuis ${when}.`;
	return `${name}\u00a0: ${what}${formatNumber(a.y)} → ${formatNumber(b.y)}${NBSP}${unit} en ${when}.`;
}

/**
 * Curve of one exercise: estimated strength (loaded exercises) or best set in reps (bodyweight),
 * with the model's 80 % interval after each session, replayed from the journal up to that day.
 */
export function exerciseSeries(
	ctx: CoachContext,
	exerciseId: string,
	opts: SeriesOptions
): ExerciseSeries | null {
	const ex = exerciseById(exerciseId);
	if (!ex) return null;
	const bests = sessionBests(opts.sets, ctx.equipment);
	if (bests.length === 0) return null;
	const kind: SeriesKind =
		ex.mode === 'isometric' ? 'hold' : ex.mode === 'bodyweight_reps' ? 'reps' : 'strength';
	const unit = kind === 'strength' ? 'kg' : kind === 'hold' ? 's' : 'reps';
	const shown = bests.slice(-(opts.maxPoints ?? MAX_POINTS));

	const points: SeriesPoint[] = shown.map((b) => {
		const lastAt = Math.max(
			...opts.sets.filter((s) => s.sessionId === b.sessionId).map((s) => s.at)
		);
		let y = b.score;
		let low = y;
		let high = y;
		if (kind !== 'hold') {
			const events = ctx.events.filter((e) => e.at <= lastAt);
			const est = createEnv({ ...ctx, events, now: lastAt })
				.models()
				.byEx.get(exerciseId)
				?.filter.estimate();
			if (est) {
				if (kind === 'strength') {
					y = est.value;
					low = est.low;
					high = est.high;
				} else {
					low = (y * est.low) / est.value;
					high = (y * est.high) / est.value;
				}
			}
		}
		return {
			sessionId: b.sessionId,
			at: b.at,
			label: formatShortDate(b.at),
			y: round1(y),
			low: round1(low),
			high: round1(high),
			record: opts.recordSessions.has(b.sessionId)
		};
	});
	if (kind === 'reps' || kind === 'hold')
		for (const [i, p] of points.entries()) {
			const best = shown[i].best.result;
			p.y = kind === 'hold' ? (best.holdS ?? 0) : (best.reps ?? 0);
			p.low = Math.min(p.low, p.y);
			p.high = Math.max(p.high, p.y);
		}

	const m = createEnv(ctx).models().byEx.get(exerciseId)?.filter;
	const series = {
		exerciseId,
		name: ex.name,
		kind,
		unit,
		points,
		sessions: bests.length,
		weeklyChange: m && bests.length >= 3 ? m.estimate().weeklyChange : null,
		trend: m ? m.trend() : null,
		confidence: m ? m.confidence() : null
	};
	return { ...series, answer: answerFor(series) };
}

/** Same score scale as records, exposed for « meilleure série » on the exercise sheet. */
export function bestSet(sets: readonly EffectiveSet[], equipment: CoachContext['equipment']) {
	let best: EffectiveSet | null = null;
	let top = -Infinity;
	for (const s of sets) {
		const sc = setScore(s.result, equipment);
		if (sc > top) {
			top = sc;
			best = s;
		}
	}
	return best;
}
