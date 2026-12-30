import { describe, expect, it } from 'vitest';
import { prefillSets } from '../../../src/lib/past/prefill';
import type { PickRow } from '../../../src/lib/coach-view/pick';
import type { LastPerformance } from '../../../src/lib/db/views/session';

const kg = (n: number) => ({ kind: 'implement', kg: n, count: 2 }) as const;
const row = (mode: 'load_reps' | 'isometric') =>
	({
		sets: [0, 1, 2].map(() => ({
			mode,
			load: mode === 'isometric' ? { kind: 'none' } : kg(10),
			plannedReps: mode === 'isometric' ? null : 9,
			repsMax: 12,
			holdS: mode === 'isometric' ? 35 : null
		}))
	}) as unknown as PickRow;

describe('prefillSets', () => {
	it('takes the coach values for a new exercise', () => {
		expect(prefillSets(row('load_reps'), null)).toEqual(
			Array(3).fill({ load: kg(10), reps: 9, holdS: null })
		);
		expect(prefillSets(row('isometric'), null)[0]).toEqual({
			load: { kind: 'none' },
			reps: null,
			holdS: 35
		});
	});

	it('repeats the last performance when there is one', () => {
		const last = {
			sets: [
				{ result: { load: kg(14), reps: 11, holdS: null } },
				{ result: { load: kg(14), reps: 0, holdS: null } }
			]
		} as unknown as LastPerformance;
		expect(prefillSets(row('load_reps'), last)).toEqual([
			{ load: kg(14), reps: 11, holdS: null },
			{ load: kg(14), reps: 1, holdS: null }
		]);
	});
});
