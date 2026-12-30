import { describe, expect, it } from 'vitest';
import type { SetResult } from '$lib/domain';
import type { SetResultExt } from '$lib/domain/ext-l6';
import { withSides } from '$lib/session/correct';

const base: SetResult = {
	mode: 'load_reps',
	load: { kind: 'implement', kg: 10, count: 1 },
	reps: 8,
	holdS: null,
	rir: 2,
	tempo: { eccentricS: 2, pauseS: 0 },
	side: 'both'
};
const sided: SetResultExt = {
	...base,
	sides: { left: { reps: 10, holdS: null }, right: { reps: 8, holdS: null } }
};

describe('withSides', () => {
	it('gives the corrected reps to both sides', () => {
		expect(withSides(sided, { reps: 11 })).toEqual({
			reps: 11,
			sides: { left: { reps: 11, holdS: null }, right: { reps: 11, holdS: null } }
		});
	});

	it('leaves the sides alone when only the load or the reserve changes', () => {
		expect(withSides(sided, { rir: 0 })).toEqual({ rir: 0 });
		expect(withSides(base, { reps: 9 })).toEqual({ reps: 9 });
	});
});
