/* Pure helpers of FitTitle (R8). */

/** Sizes tried by FitTitle, from max down to min in `step` px. */
export function fitSizes(max: number, min: number, step = 4): number[] {
	const out: number[] = [];
	for (let s = max; s > min; s -= step) out.push(s);
	out.push(Math.min(min, max));
	return out;
}

/**
 * First size whose text fits in `lines` lines; the smallest size when none does
 * (the component then clamps with an ellipsis). `lineCount(size)` measures the real layout.
 */
export function pickFitSize(
	max: number,
	min: number,
	lines: number,
	lineCount: (size: number) => number,
	step = 4
): { size: number; fits: boolean } {
	const sizes = fitSizes(max, min, step);
	for (const size of sizes) if (lineCount(size) <= lines) return { size, fits: true };
	return { size: sizes[sizes.length - 1], fits: false };
}
