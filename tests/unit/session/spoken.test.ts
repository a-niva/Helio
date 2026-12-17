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

describe('spokenNextSet with the exercise context', () => {
	const kg = {
		...base,
		load: { kind: 'implement', kg: 16, count: 1 },
		plannedReps: 10
	} as PlannedSet;

	it('says « sur N » when the set count is known', () => {
		expect(spokenNextSet(1, kg, { setCount: 3 })).toBe('Série 2 sur 3 : 16 kilos, 10 répétitions');
	});

	it('names the exercise only when it changes', () => {
		const goblet = {
			...kg,
			load: { kind: 'implement', kg: 20, count: 1 },
			plannedReps: 11
		} as PlannedSet;
		expect(
			spokenNextSet(0, goblet, { setCount: 3, name: 'Squat gobelet', nameChanged: true })
		).toBe('Squat gobelet. Série 1 sur 3 : 20 kilos, 11 répétitions');
		expect(
			spokenNextSet(1, kg, { setCount: 3, name: 'Squat gobelet', nameChanged: false })
		).not.toContain('Squat');
	});

	it('opens with « Dernière série » on the last set', () => {
		expect(spokenNextSet(2, { ...base, plannedReps: 12 }, { setCount: 3 })).toBe(
			'Dernière série. 12 répétitions'
		);
		expect(spokenNextSet(2, kg, { setCount: 3 })).toBe('Dernière série. 16 kilos, 10 répétitions');
	});

	it('handles holds', () => {
		const hold = { ...base, mode: 'isometric', holdS: 30, plannedReps: null } as PlannedSet;
		expect(spokenNextSet(0, hold, { setCount: 2, name: 'Planche', nameChanged: true })).toBe(
			'Planche. Série 1 sur 2 : 30 secondes'
		);
	});

	it('does not call a single set « dernière »', () => {
		expect(spokenNextSet(0, base, { setCount: 1 })).toBe('Série 1 : 10 répétitions');
	});
});
