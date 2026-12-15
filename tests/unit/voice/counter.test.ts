import { describe, expect, it } from 'vitest';
import { createCounter, stepCounter } from '$lib/voice';

describe('stepCounter', () => {
	it('ignores n <= cur silently', () => {
		const { cur, result } = stepCounter(5, 5, false, false);
		expect(cur).toBe(5);
		expect(result).toMatchObject({ type: 'ignored', silent: true });
		expect(stepCounter(5, 2, true, false).result).toMatchObject({ type: 'ignored', silent: true });
	});

	it('weak words only count when exactly expected', () => {
		expect(stepCounter(5, 8, true, false).result).toMatchObject({ type: 'ignored', silent: false });
		expect(stepCounter(5, 6, true, false)).toEqual({
			cur: 6,
			result: { type: 'count', n: 6, filled: [] }
		});
	});

	it('fills jumps of 2 and 3 only', () => {
		expect(stepCounter(5, 7, false, false).result).toEqual({ type: 'count', n: 7, filled: [6] });
		expect(stepCounter(5, 8, false, false).result).toEqual({ type: 'count', n: 8, filled: [6, 7] });
		expect(stepCounter(5, 9, false, false).result.type).toBe('ignored');
	});

	it('announces a total only from 0 and as the sole number', () => {
		expect(stepCounter(0, 12, false, true)).toEqual({
			cur: 12,
			result: { type: 'announce', n: 12 }
		});
		expect(stepCounter(0, 12, false, false).result.type).toBe('ignored');
		expect(stepCounter(1, 12, false, true).result.type).toBe('ignored');
		expect(stepCounter(0, 12, true, true).result.type).toBe('ignored');
	});

	it('gives a readable reason', () => {
		const r = stepCounter(2, 9, false, false).result;
		expect(r.type === 'ignored' && r.reason).toContain('expected 3');
	});
});

describe('createCounter', () => {
	it('tracks cur and filled, and resets', () => {
		const c = createCounter();
		c.step(1, false, false);
		c.step(4, false, false);
		expect(c.cur).toBe(4);
		expect(c.filled).toEqual([2, 3]);
		c.reset();
		expect(c.cur).toBe(0);
		expect(c.filled).toEqual([]);
	});
});
