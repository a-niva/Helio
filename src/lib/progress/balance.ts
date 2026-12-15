import { exerciseById } from '$lib/catalog';
import { MUSCLE_LABEL } from '$lib/coach/zones';
import type { EffectiveSet } from '$lib/db';
import { MUSCLES, type Experience, type Muscle } from '$lib/domain';
import { addWeeks, plural, weekStart } from './dates';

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
}

export interface BalanceView {
	enough: boolean;
	rows: BalanceRow[];
	weekStarts: number[];
	/** Total sets per week, for the mini-curve. */
	totals: number[];
	answer: string;
}

/** Sets per muscle (main muscle) over the last full weeks, against a target per level. */
export function balance(
	sets: readonly EffectiveSet[],
	now: number,
	experience: Experience
): BalanceView {
	const empty: BalanceView = {
		enough: false,
		rows: [],
		weekStarts: [],
		totals: [],
		answer: 'Reviens après ta première semaine complète.'
	};
	if (sets.length === 0) return empty;
	const current = weekStart(now);
	const first = weekStart(Math.min(...sets.map((s) => s.at)));
	const starts: number[] = [];
	for (let i = BALANCE_WEEKS; i >= 1; i--) {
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
		return {
			muscle: m,
			label: MUSCLE_LABEL[m],
			index: i + 1,
			target,
			weeks,
			under: weeks.filter((n) => n < target).length
		};
	});
	const lacking = rows.filter((r) => r.under > 0).sort((a, b) => b.under - a.under);
	const n = starts.length;
	let answer = 'Tous les muscles sont dans la cible.';
	if (lacking.length === 1)
		answer = `${lacking[0].label} sous la cible ${lacking[0].under}\u00a0${plural(lacking[0].under, 'semaine', 'semaines')} sur ${n}. Le reste est dans la cible.`;
	else if (lacking.length > 1)
		answer = `${lacking.length}\u00a0muscles sous la cible ces ${n}\u00a0dernières semaines, surtout ${lacking[0].label.toLowerCase()}.`;
	return { enough: true, rows, weekStarts: starts, totals, answer };
}
