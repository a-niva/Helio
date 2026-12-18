/** Pure helpers of the charts (no DOM). */

/** One point of the interactive time series (ChartPro). */
export interface ChartProPoint {
	id: string;
	at: number;
	y: number;
	/** Usual variation band, drawn when low < high somewhere. */
	low?: number;
	high?: number;
	record?: boolean;
	/** Short date shown on the axis and in the tooltip ("12 déc."). */
	date: string;
	/** Third line of the tooltip ("22 kg × 13 · 12 · 11 · 2 en réserve"). */
	detail?: string;
	/** Coach decision of that day on this exercise ("Coach : 22 kg (accepté)"), shown in the tooltip. */
	coach?: string;
}

/** One point of the rhythm chart: spacing of a rep since the previous one. */
export interface RhythmPoint {
	/** Rep number, 2 to n. */
	rep: number;
	y: number;
	/** Rep filled in by the counter: hollow point, dashed segments. */
	filled?: boolean;
}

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

const DAY_MS = 86_400_000;

/** Index of the value of `xs` (ascending) closest to `x`; the earlier one on a tie, -1 when empty. */
export function nearestIndex(xs: readonly number[], x: number): number {
	if (xs.length === 0) return -1;
	let lo = 0;
	let hi = xs.length - 1;
	while (hi - lo > 1) {
		const mid = (lo + hi) >> 1;
		if (xs[mid] <= x) lo = mid;
		else hi = mid;
	}
	return Math.abs(xs[hi] - x) < Math.abs(xs[lo] - x) ? hi : lo;
}

/** Points that get a dot: all of them up to `max`, otherwise only the special ones (last, best). */
export function markerIndices(n: number, special: readonly number[], max = 24): number[] {
	if (n <= max) return Array.from({ length: n }, (_, i) => i);
	return [...new Set(special.filter((i) => i >= 0 && i < n))].sort((a, b) => a - b);
}

export interface Trend {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	/** Change per day. */
	perDay: number;
}

/**
 * Least-squares line over the last `windowDays` before the last point, null with fewer than two
 * distinct dates in that window.
 */
export function linearTrend(
	points: readonly { at: number; y: number }[],
	windowDays = 28
): Trend | null {
	if (points.length < 2) return null;
	const end = points[points.length - 1].at;
	const win = points.filter((p) => p.at >= end - windowDays * DAY_MS);
	if (win.length < 2 || win[0].at === end) return null;
	const n = win.length;
	const mx = win.reduce((s, p) => s + p.at, 0) / n;
	const my = win.reduce((s, p) => s + p.y, 0) / n;
	let num = 0;
	let den = 0;
	for (const p of win) {
		num += (p.at - mx) * (p.y - my);
		den += (p.at - mx) ** 2;
	}
	const slope = den === 0 ? 0 : num / den;
	const at = (x: number) => my + slope * (x - mx);
	const x0 = win[0].at;
	return { x0, y0: at(x0), x1: end, y1: at(end), perDay: slope * DAY_MS };
}

export interface Segment {
	/** 0..1 of the whole. */
	share: number;
	/** 0..1, cumulative share before this part. */
	start: number;
}

/** Proportions of a part-to-whole bar; a zero part has no width. All zero when the total is zero. */
export function segmentShares(values: readonly number[]): Segment[] {
	const total = values.reduce((s, v) => s + Math.max(0, v), 0);
	let start = 0;
	return values.map((v) => {
		const share = total > 0 ? Math.max(0, v) / total : 0;
		const seg = { share, start };
		start += share;
		return seg;
	});
}

/** Whole percentages that add up to 100 (largest remainder), all zero when the total is zero. */
export function roundedPercents(values: readonly number[]): number[] {
	const total = values.reduce((s, v) => s + Math.max(0, v), 0);
	if (total === 0) return values.map(() => 0);
	const raw = values.map((v) => (100 * Math.max(0, v)) / total);
	const out = raw.map(Math.floor);
	let left = 100 - out.reduce((s, v) => s + v, 0);
	const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
	for (const [, i] of order) {
		if (left <= 0) break;
		out[i]++;
		left--;
	}
	return out;
}

export interface TipBox {
	left: number;
	top: number;
	side: 'left' | 'right' | 'above' | 'below';
}

/**
 * Position of the tooltip of a scrubbed point: beside the point, on the roomier side, aligned to
 * the top of the plot; it stays inside [0, width] × [0, height] and never covers the point.
 */
export function placeTip(o: {
	x: number;
	y: number;
	tipW: number;
	tipH: number;
	width: number;
	height: number;
	gap?: number;
	top?: number;
}): TipBox {
	const gap = o.gap ?? 12;
	const clampX = (v: number) => Math.max(0, Math.min(v, o.width - o.tipW));
	const clampY = (v: number) => Math.max(0, Math.min(v, o.height - o.tipH));
	const side: 'left' | 'right' = o.x > o.width / 2 ? 'left' : 'right';
	const want = side === 'left' ? o.x - gap - o.tipW : o.x + gap;
	const left = clampX(want);
	const top = clampY(o.top ?? 0);
	const coversX = left < o.x + gap / 2 && left + o.tipW > o.x - gap / 2;
	const coversY = top < o.y + gap / 2 && top + o.tipH > o.y - gap / 2;
	if (!(coversX && coversY)) return { left, top, side };
	const above = o.y - gap - o.tipH;
	if (above >= 0) return { left: clampX(o.x - o.tipW / 2), top: above, side: 'above' };
	return { left: clampX(o.x - o.tipW / 2), top: clampY(o.y + gap), side: 'below' };
}

/** Column thickness for `n` columns in `width` with a fixed gap, capped (bars never fill the slot). */
export function columnWidth(n: number, width: number, gap = 2, max = 24): number {
	if (n <= 0) return 0;
	return Math.max(1, Math.min(max, (width - gap * (n - 1)) / n));
}

/** Keyboard move over n points: ←/→ by one, Home/End to the ends; null for other keys. */
export function stepIndex(i: number, n: number, key: string): number | null {
	if (n === 0) return null;
	const cur = i < 0 ? (key === 'ArrowLeft' ? n : -1) : i;
	if (key === 'ArrowRight') return Math.min(n - 1, cur + 1);
	if (key === 'ArrowLeft') return Math.max(0, cur - 1);
	if (key === 'Home') return 0;
	if (key === 'End') return n - 1;
	return null;
}

/** SVG path of a column with a rounded top (radius r) and a square base at `base`. */
export function columnPath(x: number, w: number, top: number, base: number, r = 4): string {
	const h = base - top;
	if (h <= 0 || w <= 0) return '';
	const rr = Math.min(r, w / 2, h);
	return `M${x} ${base}V${top + rr}Q${x} ${top} ${x + rr} ${top}H${x + w - rr}Q${x + w} ${top} ${x + w} ${top + rr}V${base}Z`;
}

/** Diamond centred on (x, y), half-diagonal h. */
export function diamondPath(x: number, y: number, h: number): string {
	return `M${x} ${y - h}L${x + h} ${y}L${x} ${y + h}L${x - h} ${y}Z`;
}

export const PAUSE_DAYS = 14;

export interface PauseSplit {
	/** Inclusive index ranges of the continuous runs. */
	segments: [number, number][];
	/** Point index -> days since the previous point, for the first point after a pause. */
	pauses: Map<number, number>;
}

/** Cuts a chronological series where two points are more than `gapDays` apart. */
export function splitOnPause(ats: readonly number[], gapDays = PAUSE_DAYS): PauseSplit {
	const segments: [number, number][] = [];
	const pauses = new Map<number, number>();
	if (ats.length === 0) return { segments, pauses };
	let from = 0;
	for (let i = 1; i <= ats.length; i++) {
		const days = i < ats.length ? (ats[i] - ats[i - 1]) / DAY_MS : 0;
		if (i === ats.length || days > gapDays) {
			segments.push([from, i - 1]);
			if (i < ats.length) pauses.set(i, Math.round(days));
			from = i;
		}
	}
	return { segments, pauses };
}

/** "après 3 sem. de pause" (weeks, rounded). */
export function pauseText(days: number): string {
	return `après ${Math.max(2, Math.round(days / 7))}\u00a0sem. de pause`;
}

export interface MonthTick {
	at: number;
	x: number;
	text: string;
}

/**
 * One tick per month start inside [t0, t1], thinned (every 2nd, 3rd... month) to at most `max`
 * labels that never overlap and stay within [minX, maxX]. January carries the year when the range
 * spans more than a year.
 */
export function monthTicks(
	t0: number,
	t1: number,
	xOf: (at: number) => number,
	o: { minX: number; maxX: number; max?: number; charW?: number; gap?: number }
): MonthTick[] {
	if (!(t1 > t0)) return [];
	const max = o.max ?? 6;
	const charW = o.charW ?? 8;
	const gap = o.gap ?? 12;
	const multiYear = t1 - t0 > 366 * DAY_MS;
	const all: MonthTick[] = [];
	const d = new Date(t0);
	d.setDate(1);
	d.setHours(0, 0, 0, 0);
	if (d.getTime() < t0) d.setMonth(d.getMonth() + 1);
	for (; d.getTime() <= t1; d.setMonth(d.getMonth() + 1)) {
		let text = d.toLocaleDateString('fr-FR', { month: 'short' });
		if (multiYear && d.getMonth() === 0) text += ` ${String(d.getFullYear()).slice(2)}`;
		all.push({ at: d.getTime(), x: xOf(d.getTime()), text });
	}
	const half = (t: MonthTick) => (t.text.length * charW) / 2;
	const fits = (t: MonthTick) => t.x - half(t) >= o.minX && t.x + half(t) <= o.maxX;
	for (let step = 1; step <= all.length; step++) {
		for (let offset = 0; offset < step; offset++) {
			const pick = all.filter((_, i) => i % step === offset).filter(fits);
			if (pick.length === 0 || pick.length > max) continue;
			let ok = true;
			for (let i = 1; i < pick.length; i++)
				if (pick[i].x - pick[i - 1].x < half(pick[i - 1]) + half(pick[i]) + gap) ok = false;
			if (ok) return pick;
		}
	}
	return all.filter(fits).slice(0, 1);
}

export interface Band {
	from: number;
	to: number;
}

/** Weeks (Monday starts) merged into continuous bands, clipped to [t0, t1]; empty ones dropped. */
export function weekBands(weekStarts: readonly number[], t0: number, t1: number): Band[] {
	const out: Band[] = [];
	for (const w of [...weekStarts].sort((a, b) => a - b)) {
		const e = new Date(w);
		e.setDate(e.getDate() + 7);
		const from = Math.max(w, t0);
		const to = Math.min(e.getTime(), t1);
		if (to <= from) continue;
		const prev = out[out.length - 1];
		if (prev && from - prev.to <= DAY_MS) prev.to = to;
		else out.push({ from, to });
	}
	return out;
}
