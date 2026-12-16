import { describe, expect, it } from 'vitest';
import {
	bestPointIndex,
	columnPath,
	columnWidth,
	diamondPath,
	linearTrend,
	markerIndices,
	nearestIndex,
	niceAxis,
	placeTip,
	roundedPercents,
	segmentShares,
	stepIndex
} from '$lib/ui/chart';

describe('niceAxis', () => {
	it('gives 3 round ticks with a step of 1, 2 or 5 x 10^n', () => {
		expect(niceAxis(42, 58).ticks).toEqual([40, 50, 60]);
		expect(niceAxis(0, 8).ticks).toEqual([0, 5, 10]);
		expect(niceAxis(102, 119).ticks).toEqual([100, 110, 120]);
		expect(niceAxis(6, 9.5).ticks).toEqual([6, 8, 10]);
	});
	it('covers the data and stays integer for spans of at least 3', () => {
		for (const [lo, hi] of [
			[3.2, 6.4],
			[17, 23],
			[0.4, 11.7],
			[1000, 1260]
		]) {
			const a = niceAxis(lo, hi);
			expect(a.min).toBeLessThanOrEqual(lo);
			expect(a.max).toBeGreaterThanOrEqual(hi);
			expect(a.ticks.every(Number.isInteger)).toBe(true);
			const m = a.step / 10 ** Math.floor(Math.log10(a.step));
			expect([1, 2, 5]).toContain(Math.round(m));
		}
	});
	it('allows decimals for small spans and handles flat series', () => {
		expect(niceAxis(0.1, 0.4).ticks).toEqual([0, 0.2, 0.4]);
		const flat = niceAxis(7, 7);
		expect(flat.min).toBeLessThanOrEqual(7);
		expect(flat.max).toBeGreaterThanOrEqual(7);
	});
});

describe('bestPointIndex', () => {
	it('marks only the best point, the first one on a tie', () => {
		expect(bestPointIndex([3, 9, 5, 9])).toBe(1);
		expect(bestPointIndex([])).toBe(-1);
		expect(bestPointIndex([4])).toBe(0);
	});
});

describe('nearestIndex (scrub snapping)', () => {
	it('snaps to the closest x, the earlier one on a tie', () => {
		const xs = [0, 10, 20, 40];
		expect(nearestIndex(xs, -5)).toBe(0);
		expect(nearestIndex(xs, 4)).toBe(0);
		expect(nearestIndex(xs, 6)).toBe(1);
		expect(nearestIndex(xs, 5)).toBe(0);
		expect(nearestIndex(xs, 31)).toBe(3);
		expect(nearestIndex(xs, 99)).toBe(3);
		expect(nearestIndex([7], 0)).toBe(0);
		expect(nearestIndex([], 3)).toBe(-1);
	});
});

describe('markerIndices (visible points)', () => {
	it('draws every point up to 24, then only the special ones', () => {
		expect(markerIndices(3, [2, 1])).toEqual([0, 1, 2]);
		expect(markerIndices(24, [23])).toHaveLength(24);
		expect(markerIndices(60, [59, 12, 59])).toEqual([12, 59]);
		expect(markerIndices(30, [-1, 29])).toEqual([29]);
	});
});

describe('linearTrend', () => {
	const D = 86_400_000;
	it('fits the last 4 weeks only', () => {
		const pts = [
			{ at: 0, y: 100 },
			{ at: 30 * D, y: 10 },
			{ at: 37 * D, y: 12 },
			{ at: 44 * D, y: 14 }
		];
		const t = linearTrend(pts)!;
		expect(t.x0).toBe(30 * D);
		expect(t.x1).toBe(44 * D);
		expect(t.y0).toBeCloseTo(10);
		expect(t.y1).toBeCloseTo(14);
		expect(t.perDay).toBeCloseTo(2 / 7);
	});
	it('needs two dates in the window', () => {
		expect(linearTrend([{ at: 0, y: 1 }])).toBeNull();
		expect(
			linearTrend([
				{ at: 0, y: 1 },
				{ at: 60 * D, y: 2 }
			])
		).toBeNull();
	});
});

describe('segmentShares and roundedPercents', () => {
	it('splits a whole, zero parts take no room', () => {
		const s = segmentShares([3, 1, 0, 1]);
		expect(s.map((x) => x.share)).toEqual([0.6, 0.2, 0, 0.2]);
		expect(s.map((x) => x.start)).toEqual([0, 0.6, 0.8, 0.8]);
		expect(segmentShares([0, 0]).every((x) => x.share === 0)).toBe(true);
	});
	it('rounds percentages to a total of 100', () => {
		expect(roundedPercents([1, 1, 1])).toEqual([34, 33, 33]);
		expect(roundedPercents([3, 1, 1])).toEqual([60, 20, 20]);
		expect(roundedPercents([0, 0])).toEqual([0, 0]);
	});
});

describe('placeTip', () => {
	const base = { tipW: 120, tipH: 70, width: 340, height: 220 };
	it('goes to the roomier side and stays within bounds', () => {
		const r = placeTip({ ...base, x: 300, y: 40 });
		expect(r.side).toBe('left');
		expect(r.left + 120).toBeLessThanOrEqual(300);
		const l = placeTip({ ...base, x: 10, y: 40 });
		expect(l.side).toBe('right');
		expect(l.left).toBeGreaterThan(10);
		for (const x of [0, 50, 170, 171, 339]) {
			const p = placeTip({ ...base, x, y: 100 });
			expect(p.left).toBeGreaterThanOrEqual(0);
			expect(p.left + 120).toBeLessThanOrEqual(340);
			expect(p.top + 70).toBeLessThanOrEqual(220);
		}
	});
	it('never covers the point, even when the tooltip is wide', () => {
		const wide = { tipW: 300, tipH: 60, width: 340, height: 220 };
		for (const [x, y] of [
			[170, 20],
			[170, 150],
			[20, 30]
		]) {
			const p = placeTip({ ...wide, x, y });
			const coversX = p.left < x && p.left + 300 > x;
			const coversY = p.top < y && p.top + 60 > y;
			expect(coversX && coversY).toBe(false);
		}
	});
});

describe('columns and keyboard', () => {
	it('caps the column thickness at 24 px', () => {
		expect(columnWidth(4, 300)).toBe(24);
		expect(columnWidth(26, 300)).toBeCloseTo((300 - 50) / 26);
		expect(columnWidth(0, 300)).toBe(0);
	});
	it('moves with arrows, Home and End', () => {
		expect(stepIndex(-1, 5, 'ArrowRight')).toBe(0);
		expect(stepIndex(-1, 5, 'ArrowLeft')).toBe(4);
		expect(stepIndex(4, 5, 'ArrowRight')).toBe(4);
		expect(stepIndex(0, 5, 'ArrowLeft')).toBe(0);
		expect(stepIndex(2, 5, 'Home')).toBe(0);
		expect(stepIndex(2, 5, 'End')).toBe(4);
		expect(stepIndex(2, 5, 'a')).toBeNull();
		expect(stepIndex(-1, 0, 'End')).toBeNull();
	});
	it('draws a column with a square base and nothing when empty', () => {
		expect(columnPath(0, 10, 20, 50)).toMatch(/^M0 50V/);
		expect(columnPath(0, 10, 50, 50)).toBe('');
		expect(diamondPath(10, 10, 5)).toBe('M10 5L15 10L10 15L5 10Z');
	});
});
