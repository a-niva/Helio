/** Pure helpers of the line charts (no DOM). */

const NICE = [1, 2, 5];

export interface Axis {
	/** Three round values, bottom to top; the first is <= the data minimum, the last >= its maximum. */
	ticks: [number, number, number];
	min: number;
	max: number;
	step: number;
}

function clean(n: number): number {
	return Math.round(n * 1e9) / 1e9;
}

/** Three round Y ticks (step 1, 2 or 5 times 10^n) covering [lo, hi]. */
export function niceAxis(lo: number, hi: number): Axis {
	if (!Number.isFinite(lo) || !Number.isFinite(hi))
		return { ticks: [0, 1, 2], min: 0, max: 2, step: 1 };
	if (hi < lo) [lo, hi] = [hi, lo];
	const span = hi > lo ? hi - lo : 1;
	let exp = Math.floor(Math.log10(span / 2)) - 1;
	for (let guard = 0; guard < 40; guard++, exp++) {
		for (const m of NICE) {
			const step = clean(m * 10 ** exp);
			const t0 = clean(Math.floor(lo / step + 1e-9) * step);
			if (t0 + 2 * step >= hi - 1e-9) {
				return {
					ticks: [t0, clean(t0 + step), clean(t0 + 2 * step)],
					min: t0,
					max: clean(t0 + 2 * step),
					step
				};
			}
		}
	}
	return { ticks: [lo, (lo + hi) / 2, hi], min: lo, max: hi, step: (hi - lo) / 2 };
}

/** Index of the best point of the series (first one reaching the maximum), -1 when empty. */
export function bestPointIndex(ys: readonly number[]): number {
	let best = -1;
	for (let i = 0; i < ys.length; i++) if (best < 0 || ys[i] > ys[best]) best = i;
	return best;
}
