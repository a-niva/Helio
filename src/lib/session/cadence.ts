import type { SetCadencePayload } from '$lib/domain/ext-l9';

/** Pure helpers of the « Rythme de la série » chart (spec refonte/07). */

export const MIN_REPS_SHOWN = 5;
export const MIN_REPS_COMPARE = 7;
export const MAX_FILLED = 1;
export const SLOW_THRESHOLD = 0.15;
export const USUAL_POINTS = 0.1;
export const USUAL_SETS = 10;
export const USUAL_MIN_SETS = 3;

/** In posed rest, a rest shorter than this keeps the giant timer alone. */
export const MIN_POSED_REST_S = 30;

export interface CadenceInput {
	voiceOn: boolean;
	channel: string;
	isometric: boolean;
	unilateral: boolean;
	posed: boolean;
	restTotalS: number;
	cadence: Pick<SetCadencePayload, 'repOffsetsMs' | 'filled'> | null;
}

export function showCadence(i: CadenceInput): boolean {
	const c = i.cadence;
	if (!c || !i.voiceOn || i.channel !== 'voice_counted' || i.isometric || i.unilateral)
		return false;
	if (i.posed && i.restTotalS < MIN_POSED_REST_S) return false;
	return c.repOffsetsMs.length - c.filled.length >= MIN_REPS_SHOWN && c.filled.length <= MAX_FILLED;
}

export interface Interval {
	/** Rep number (2 to n). */
	rep: number;
	sec: number;
	filled: boolean;
}

/** Spacing of each rep since the previous one; the interval across a filled rep is split evenly. */
export function repIntervals(c: Pick<SetCadencePayload, 'repOffsetsMs' | 'filled'>): Interval[] {
	const filled = new Set(c.filled);
	const t = c.repOffsetsMs;
	const out: Interval[] = [];
	let prev = -1; // index of the last timestamped rep
	for (let i = 0; i < t.length; i++) {
		if (filled.has(i + 1)) continue;
		if (prev >= 0) {
			const gap = i - prev;
			const sec = (t[i] - t[prev]) / 1000 / gap;
			for (let k = prev + 1; k <= i; k++) out.push({ rep: k + 1, sec, filled: filled.has(k + 1) });
		}
		prev = i;
	}
	return out;
}

export function median(xs: readonly number[]): number {
	if (xs.length === 0) return 0;
	const s = [...xs].sort((a, b) => a - b);
	const m = s.length >> 1;
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Median of the first three intervals (fewer if fewer exist). */
export function startingPace(secs: readonly number[]): number {
	return median(secs.slice(0, 3));
}

export interface UsualPoint {
	rep: number;
	/** Seconds, scaled to the current set's starting pace. */
	sec: number;
}

/**
 * Mean fatigue shape of previous sets: each is divided by its own starting pace, averaged per rep
 * number where at least 3 sets reach it, then scaled to `pace`. Only the latest 10 sets count.
 */
export function usualProfile(history: readonly Interval[][], pace: number): UsualPoint[] | null {
	const sets = history.slice(-USUAL_SETS);
	const sums = new Map<number, number[]>();
	for (const set of sets) {
		const p = startingPace(set.map((x) => x.sec));
		if (p <= 0) continue;
		for (const x of set) {
			const list = sums.get(x.rep) ?? [];
			list.push(x.sec / p);
			sums.set(x.rep, list);
		}
	}
	const out: UsualPoint[] = [];
	for (const [rep, list] of [...sums].sort((a, b) => a[0] - b[0]))
		if (list.length >= USUAL_MIN_SETS)
			out.push({ rep, sec: (list.reduce((a, b) => a + b, 0) / list.length) * pace });
	return out.length >= 2 ? out : null;
}

/** Last 3 over first 3 intervals, minus 1 (0.35 = 35 % slower); null below 7 reps. */
export function slowdown(secs: readonly number[]): number | null {
	if (secs.length < MIN_REPS_COMPARE - 1) return null;
	const first = median(secs.slice(0, 3));
	if (first <= 0) return null;
	return median(secs.slice(-3)) / first - 1;
}

/** Same ratio on the usual profile, over the rep numbers of a set of `reps` reps. */
export function usualSlowdown(usual: readonly UsualPoint[], reps: number): number | null {
	const at = (from: number, to: number) =>
		usual.filter((p) => p.rep >= from && p.rep <= to).map((p) => p.sec);
	const first = at(2, 4);
	const last = at(reps - 2, reps);
	if (first.length < 2 || last.length < 2) return null;
	const f = median(first);
	return f > 0 ? median(last) / f - 1 : null;
}

const NBSP = ' ';
const decimal = (n: number) => n.toFixed(1).replace('.', ',');

export function roundTo5(pct: number): number {
	return Math.round(pct / 5) * 5;
}

/** The plain sentence above the chart. `usual` is the usual profile (already scaled), when it exists. */
export function rhythmSentence(
	secs: readonly number[],
	usual: readonly UsualPoint[] | null
): string {
	const r = slowdown(secs);
	if (r === null) return `Environ ${decimal(median(secs))}${NBSP}s par rep.`;
	let text: string;
	if (r >= SLOW_THRESHOLD)
		text = `Tes 3 dernières reps ont ralenti de ${roundTo5(r * 100)}${NBSP}%.`;
	else if (r <= -SLOW_THRESHOLD) text = 'Tu as accéléré sur la fin.';
	else text = 'Rythme régulier jusqu’au bout.';
	const u = usual ? usualSlowdown(usual, secs.length + 1) : null;
	if (u === null) return text;
	const gap = r - u;
	const tail =
		gap > USUAL_POINTS
			? 'Plus que d’habitude.'
			: gap < -USUAL_POINTS
				? 'Moins que d’habitude.'
				: 'Comme d’habitude.';
	return `${text} ${tail}`;
}

/** The two short pieces of the block: the key figure (header, right) and one line under it. */
export function rhythmParts(
	secs: readonly number[],
	usual: readonly UsualPoint[] | null
): { figure: string; line: string } {
	const r = slowdown(secs);
	if (r === null) return { figure: '', line: `Environ ${decimal(median(secs))}${NBSP}s par rep.` };
	const figure =
		r >= SLOW_THRESHOLD
			? `+${roundTo5(r * 100)}${NBSP}% sur la fin`
			: r <= -SLOW_THRESHOLD
				? `−${roundTo5(-r * 100)}${NBSP}% sur la fin`
				: 'régulier';
	const u = usual ? usualSlowdown(usual, secs.length + 1) : null;
	if (u === null) return { figure, line: '' };
	const gap = r - u;
	const line =
		gap > USUAL_POINTS
			? 'Plus que d’habitude.'
			: gap < -USUAL_POINTS
				? 'Moins que d’habitude.'
				: 'Comme d’habitude.';
	return { figure, line };
}

export const rhythmLabel = () => 'RYTHME';

export interface RhythmView {
	reps: number;
	points: { rep: number; y: number; filled: boolean }[];
	baseline: number;
	usual: { rep: number; y: number }[] | null;
	sentence: string;
	figure: string;
	line: string;
	label: string;
}

/** Everything the chart and the sentence need, from the set's cadence and the exercise history. */
export function rhythmView(
	c: Pick<SetCadencePayload, 'repOffsetsMs' | 'filled'>,
	history: readonly Pick<SetCadencePayload, 'repOffsetsMs' | 'filled'>[]
): RhythmView {
	const points = repIntervals(c);
	const secs = points.map((p) => p.sec);
	const baseline = startingPace(secs);
	const past = history.filter((h) => h.filled.length <= MAX_FILLED).map(repIntervals);
	const usual = usualProfile(past, baseline);
	return {
		reps: c.repOffsetsMs.length,
		points: points.map((p) => ({ rep: p.rep, y: p.sec, filled: p.filled })),
		baseline,
		usual: usual ? usual.map((u) => ({ rep: u.rep, y: u.sec })) : null,
		sentence: rhythmSentence(secs, usual),
		...rhythmParts(secs, usual),
		label: rhythmLabel()
	};
}
