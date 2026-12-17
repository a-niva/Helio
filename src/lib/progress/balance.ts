import { exerciseById } from '$lib/catalog';
import { MUSCLE_LABEL } from '$lib/coach/zones';
import type { EffectiveSet } from '$lib/db';
import { MUSCLES, type Experience, type Muscle } from '$lib/domain';
import { formatNumber } from '$lib/ui/format';
import { addWeeks, formatShortDate, plural, weekStart } from './dates';

export const BALANCE_WEEKS = 4;
const BASE_TARGET: Record<Experience, number> = { beginner: 6, intermediate: 8, advanced: 10 };
const SMALL: ReadonlySet<Muscle> = new Set(['biceps', 'triceps', 'core']);

/** Sets per week aimed at, per muscle (half for arms and core, which also work indirectly). */
export function targetFor(muscle: Muscle, experience: Experience): number {
	const t = BASE_TARGET[experience];
	return SMALL.has(muscle) ? Math.ceil(t / 2) : t;
}

export interface BalanceRow {
	muscle: Muscle;
	label: string;
	index: number;
	target: number;
	/** Sets per week, oldest first (only weeks since the first session). */
	weeks: number[];
	under: number;
	/** Mean sets per week over the weeks shown. */
	avg: number;
	/** Upper end of the target range (sets per week). */
	upper: number;
	/** Mean under the target. */
	below: boolean;
}

export interface BalanceView {
	enough: boolean;
	rows: BalanceRow[];
	weekStarts: number[];
	/** Total sets per week, for the mini-curve. */
	totals: number[];
	answer: string;
	/** Muscles whose mean reaches the target. */
	inTarget: number;
	/** Sentence of the answer card, on the means. */
	headline: string;
}

/** Upper end of the target range: half as much again as the minimum. */
export function targetUpper(target: number): number {
	return Math.round(target * 1.5);
}

/** Short muscle names for the mini-chart. */
export const MUSCLE_SHORT: Record<Muscle, string> = {
	chest: 'Pectoraux',
	back: 'Dos',
	shoulders: 'Épaules',
	biceps: 'Biceps',
	triceps: 'Triceps',
	quads: 'Cuisses',
	glutes_hams: 'Fessiers',
	core: 'Abdos'
};

/** Sets per muscle (main muscle) over the last full weeks, against a target per level. */
export function balance(
	sets: readonly EffectiveSet[],
	now: number,
	experience: Experience,
	weeksBack = BALANCE_WEEKS
): BalanceView {
	const empty: BalanceView = {
		enough: false,
		rows: [],
		weekStarts: [],
		totals: [],
		answer: 'Reviens après ta première semaine complète.',
		inTarget: 0,
		headline: 'Reviens après ta première semaine complète.'
	};
	if (sets.length === 0) return empty;
	const current = weekStart(now);
	const first = weekStart(Math.min(...sets.map((s) => s.at)));
	const starts: number[] = [];
	for (let i = weeksBack; i >= 1; i--) {
		const w = addWeeks(current, -i);
		if (w >= first) starts.push(w);
	}
	if (starts.length === 0) return empty;

	const counts = new Map<Muscle, number[]>(MUSCLES.map((m) => [m, starts.map(() => 0)]));
	const totals = starts.map(() => 0);
	for (const s of sets) {
		const wi = starts.indexOf(weekStart(s.at));
		if (wi < 0) continue;
		totals[wi]++;
		const ex = exerciseById(s.exerciseId);
		if (!ex) continue;
		for (const m of ex.primary) counts.get(m)![wi]++;
	}
	const rows: BalanceRow[] = MUSCLES.map((m, i) => {
		const weeks = counts.get(m)!;
		const target = targetFor(m, experience);
		const avg = Math.round((10 * weeks.reduce((s, n) => s + n, 0)) / weeks.length) / 10;
		return {
			muscle: m,
			label: MUSCLE_LABEL[m],
			index: i + 1,
			target,
			weeks,
			under: weeks.filter((n) => n < target).length,
			avg,
			upper: targetUpper(target),
			below: avg < target
		};
	});
	const lacking = rows.filter((r) => r.under > 0).sort((a, b) => b.under - a.under);
	const n = starts.length;
	let answer = 'Tous les muscles sont dans la cible.';
	if (lacking.length === 1)
		answer = `${lacking[0].label} sous la cible ${lacking[0].under}\u00a0${plural(lacking[0].under, 'semaine', 'semaines')} sur ${n}. Le reste est dans la cible.`;
	else if (lacking.length > 1)
		answer = `${lacking.length}\u00a0muscles sous la cible ces ${n}\u00a0dernières semaines, surtout ${lacking[0].label.toLowerCase()}.`;
	const below = rows.filter((r) => r.below).sort((a, b) => a.avg / a.target - b.avg / b.target);
	let headline = 'Tous les muscles sont dans la cible.';
	if (below.length === 1)
		headline = `${below[0].label}\u00a0: ${formatNumber(below[0].avg)} ${plural(below[0].avg, 'série', 'séries')} par semaine, pour ${below[0].target} visées.`;
	else if (below.length > 1)
		headline = `${below.length}\u00a0muscles sous la cible, surtout ${below[0].label.toLowerCase()}.`;
	return {
		enough: true,
		rows,
		weekStarts: starts,
		totals,
		answer,
		inTarget: rows.length - below.length,
		headline
	};
}

export interface MuscleExercise {
	exerciseId: string;
	name: string;
	sets: number;
}

/** Exercises that count for a muscle (main muscle) since `since`, the most sets first. */
export function muscleExercises(
	sets: readonly EffectiveSet[],
	muscle: Muscle,
	since: number
): MuscleExercise[] {
	const by = new Map<string, number>();
	for (const s of sets) {
		if (s.at < since) continue;
		const ex = exerciseById(s.exerciseId);
		if (!ex || !ex.primary.includes(muscle)) continue;
		by.set(s.exerciseId, (by.get(s.exerciseId) ?? 0) + 1);
	}
	return [...by]
		.map(([exerciseId, n]) => ({
			exerciseId,
			name: exerciseById(exerciseId)?.name ?? exerciseId,
			sets: n
		}))
		.sort((a, b) => b.sets - a.sets || a.name.localeCompare(b.name, 'fr'));
}

export interface MuscleWeek {
	start: number;
	sets: number;
	/** Accessible text: « Semaine du 7 déc. : 8 séries, sous la cible ». */
	text: string;
}

export interface MuscleWeeks {
	weeks: MuscleWeek[];
	target: number;
	upper: number;
	/** Top of the scale: the target zone and the busiest week both fit. */
	max: number;
}

/** Sets of one muscle week by week against its target zone [target, upper], for the drill-down. */
export function muscleWeeks(row: BalanceRow, weekStarts: readonly number[]): MuscleWeeks {
	const weeks = row.weeks.map((sets, i) => {
		const start = weekStarts[i] ?? 0;
		const where = sets < row.target ? ', sous la cible' : sets > row.upper ? ', au-dessus' : '';
		return {
			start,
			sets,
			text: `Semaine du ${formatShortDate(start)}\u00a0: ${sets}\u00a0${plural(sets, 'série', 'séries')}${where}`
		};
	});
	const max = Math.max(row.upper, ...row.weeks, 1);
	return { weeks, target: row.target, upper: row.upper, max };
}
