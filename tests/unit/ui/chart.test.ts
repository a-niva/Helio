import { describe, expect, it } from 'vitest';
import { bestPointIndex, niceAxis } from '$lib/ui/chart';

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
