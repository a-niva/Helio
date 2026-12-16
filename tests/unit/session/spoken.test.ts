import { describe, expect, it } from 'vitest';
import type { PlannedSet } from '../../../src/lib/domain';
import { spokenNextSet } from '../../../src/lib/session/spoken';

const base: PlannedSet = {
	index: 0,
	mode: 'bodyweight_reps',
	load: { kind: 'none' },
	repsMin: 8,
	repsMax: 12,
	plannedReps: 10,
	holdS: null,
	tempo: null as never,
	rirTarget: null,
	source: null as never,
	suggestionId: null
};

describe('spokenNextSet', () => {
	it('reads load and reps in full words', () => {
		const p = { ...base, load: { kind: 'implement', kg: 12, count: 2 } } as PlannedSet;
		expect(spokenNextSet(2, p)).toBe('Série 3 : 12 kilos, 10 répétitions');
	});

	it('uses a decimal comma', () => {
		const p = { ...base, load: { kind: 'barbell', totalKg: 12.5 } } as PlannedSet;
		expect(spokenNextSet(0, p)).toBe('Série 1 : 12,5 kilos, 10 répétitions');
	});

	it('drops the load for bodyweight', () => {
		expect(spokenNextSet(1, base)).toBe('Série 2 : 10 répétitions');
		const band = { ...base, load: { kind: 'band', levelId: 'x' } } as PlannedSet;
		expect(spokenNextSet(1, band)).toBe('Série 2 : 10 répétitions');
	});

	it('falls back to the top of the range without a planned value', () => {
		expect(spokenNextSet(0, { ...base, plannedReps: null })).toBe('Série 1 : 12 répétitions');
	});

	it('spells holds in seconds, singular for one', () => {
		const hold = { ...base, mode: 'isometric', holdS: 30, plannedReps: null } as PlannedSet;
		expect(spokenNextSet(1, hold)).toBe('Série 2 : 30 secondes');
		expect(spokenNextSet(1, { ...hold, holdS: 1 })).toBe('Série 2 : 1 seconde');
	});
});
