import { describe, expect, it } from 'vitest';
import { EXAMPLE_EQUIPMENT, exerciseById } from '$lib/catalog';
import type { Equipment } from '$lib/domain';
import type { EffectiveSet } from '$lib/db';
import { formatLoad, formatPlanned, formatResult, formatTarget } from '$lib/session/format';
import { loadingAdvice, plateBreakdown } from '$lib/session/loading';
import { summarize } from '$lib/session/summary';
import { buildDemoPlan } from '$lib/session/demo-plan';
import { EXERCISES } from '$lib/catalog';

const goblet = exerciseById('goblet-squat');
const one = (kg: number) => ({ kind: 'implement' as const, kg, count: 1 as const });

describe('loadingAdvice', () => {
	it('adjustable dumbbells: plates per side', () => {
		const a = loadingAdvice(EXAMPLE_EQUIPMENT, goblet, one(20), one(24));
		expect(a.headline).toBe('20 → 24\u00a0kg');
		expect(a.detail).toBe('+ 1 × 2 kg par côté');
		expect(a.same).toBe(false);
		expect(loadingAdvice(EXAMPLE_EQUIPMENT, goblet, one(24), one(20)).detail).toBe(
			'− 1 × 2 kg par côté'
		);
	});
	it('says nothing to change when equal', () => {
		expect(loadingAdvice(EXAMPLE_EQUIPMENT, goblet, one(20), one(20)).same).toBe(true);
	});
	it('fixed dumbbells: plain text', () => {
		const fixed: Equipment = {
			items: [{ kind: 'dumbbell_fixed', weightsKg: [10, 20], pairs: true }]
		};
		const a = loadingAdvice(fixed, goblet, one(10), one(20));
		expect(a.dumbbell).toBeNull();
		expect(a.detail).toBe('Prends l’haltère de 20\u00a0kg.');
	});
	it('from nothing in hand', () => {
		expect(loadingAdvice(EXAMPLE_EQUIPMENT, goblet, null, one(20)).headline).toBe(
			'Prends 20\u00a0kg'
		);
	});
	it('plate-loaded dumbbells: uses the real plate sizes', () => {
		const eq: Equipment = {
			items: [
				{
					kind: 'dumbbell_adjustable',
					minKg: 2,
					maxKg: 2,
					stepKg: 0,
					count: 2,
					plates: [
						{ kg: 2.5, count: 8 },
						{ kg: 1.25, count: 4 },
						{ kg: 0.5, count: 4 }
					]
				}
			]
		};
		expect(loadingAdvice(eq, goblet, one(9.5), one(12)).detail).toBe('Par côté : 2 × 2,5 kg');
		expect(loadingAdvice(eq, goblet, one(12), one(11.5)).detail).toBe(
			'Par côté : 1 × 2,5 kg + 1 × 1,25 kg + 2 × 0,5 kg'
		);
		expect(loadingAdvice(eq, goblet, one(4), one(2)).detail).toBe('Poignée nue.');
		expect(plateBreakdown(3.75, [2.5, 1.25, 0.5])).toEqual([
			{ n: 1, kg: 2.5 },
			{ n: 1, kg: 1.25 }
		]);
	});
	it('breaks plates down', () => {
		expect(plateBreakdown(3)).toEqual([
			{ n: 1, kg: 2 },
			{ n: 1, kg: 1 }
		]);
	});
});

describe('format', () => {
	it('formats loads and targets', () => {
		expect(formatLoad(one(20), EXAMPLE_EQUIPMENT)).toBe('20\u00a0kg');
		expect(formatLoad({ kind: 'implement', kg: 12, count: 2 }, EXAMPLE_EQUIPMENT)).toBe(
			'2\u00a0×\u00a012\u00a0kg'
		);
		const plan = buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, 0);
		expect(formatTarget(plan.blocks[0].sets)).toBe('4\u00a0séries · 10–15 · 2 en réserve');
		expect(formatTarget(plan.blocks[3].sets)).toBe('3\u00a0séries · 45\u00a0s');
		expect(formatTarget(plan.blocks[3].sets.slice(0, 1))).toBe('1\u00a0série · 45\u00a0s');
	});
	it('writes the load of a loaded hold before its duration', () => {
		const load = { kind: 'implement', kg: 14, count: 2 } as const;
		const set = { mode: 'isometric', load, reps: null, holdS: 30 } as const;
		const text = '2\u00a0×\u00a014\u00a0kg · 30\u00a0s';
		expect(formatResult(set, EXAMPLE_EQUIPMENT)).toBe(text);
		const planned = { ...buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, 0).blocks[3].sets[0], ...set };
		expect(formatPlanned(planned, EXAMPLE_EQUIPMENT)).toBe(text);
		expect(formatResult({ ...set, load: { kind: 'none' } }, EXAMPLE_EQUIPMENT)).toBe('30\u00a0s');
	});
});

describe('summarize', () => {
	const set = (result: Partial<EffectiveSet['result']>): EffectiveSet => ({
		eventId: 'x',
		at: 0,
		sessionId: 's',
		blockId: 'b',
		exerciseId: 'e',
		setIndex: 0,
		channel: 'tap',
		corrected: false,
		result: {
			mode: 'load_reps',
			load: { kind: 'none' },
			reps: 0,
			holdS: null,
			rir: null,
			tempo: { eccentricS: 0, pauseS: 0 },
			side: 'both',
			...result
		}
	});
	it('sums volume, bodyweight reps and holds', () => {
		const s = summarize(
			[
				set({ load: one(20), reps: 10 }),
				set({ load: { kind: 'implement', kg: 10, count: 2 }, reps: 10 }),
				set({ mode: 'bodyweight_reps', reps: 12 }),
				set({ mode: 'isometric', holdS: 44.5, reps: null })
			],
			0,
			33 * 60000
		);
		expect(s).toEqual({ durationMin: 10, sets: 4, volumeKg: 400, bodyweightReps: 12, holdS: 44.5 });
	});
});
