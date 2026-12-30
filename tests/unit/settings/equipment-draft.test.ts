import { describe, expect, it } from 'vitest';
import { feasibleExercises } from '$lib/catalog';
import {
	BAND_CHOICES,
	DEFAULT_PLATES,
	PLATE_CHOICES,
	draftToEquipment,
	dumbbellLoads,
	emptyDraft,
	equipmentSummary,
	equipmentToDraft,
	feasibleCount,
	hasSplitStock,
	toggleBand,
	toggleWeight
} from '$lib/settings';
import { achievableLoads, exerciseById } from '$lib/catalog';
import { loadingContext, withBarKg } from '$lib/loading-bar/loading';

describe('equipment draft', () => {
	it('an empty draft is bodyweight only and still feasible', () => {
		const eq = draftToEquipment(emptyDraft());
		expect(eq.items).toEqual([]);
		expect(feasibleCount(eq)).toBeGreaterThan(5);
	});

	it('adjustable dumbbells give min..max by step', () => {
		const d = emptyDraft();
		d.dumbbells = { ...d.dumbbells, on: true, minKg: 2, maxKg: 10, stepKg: 4 };
		expect(dumbbellLoads(d)).toEqual([2, 6, 10]);
	});

	it('fixed dumbbells use the chosen pairs and change the feasible count', () => {
		const none = feasibleCount(draftToEquipment(emptyDraft()));
		const d = emptyDraft();
		d.dumbbells = { ...d.dumbbells, on: true, mode: 'fixed', fixedKg: toggleWeight([], 10) };
		d.dumbbells.fixedKg = toggleWeight(toggleWeight(d.dumbbells.fixedKg, 20), 5);
		expect(dumbbellLoads(d)).toEqual([5, 10, 20]);
		const eq = draftToEquipment(d);
		expect(eq.items[0]).toEqual({ kind: 'dumbbell_fixed', weightsKg: [5, 10, 20], pairs: true });
		expect(feasibleCount(eq)).toBeGreaterThan(none);
	});

	it('fixed dumbbells with no pair chosen add nothing', () => {
		const d = emptyDraft();
		d.dumbbells = { ...d.dumbbells, on: true, mode: 'fixed' };
		expect(draftToEquipment(d).items).toEqual([]);
	});

	it('round-trips an equipment through the draft', () => {
		const d = emptyDraft();
		d.dumbbells = { ...d.dumbbells, on: true, minKg: 4, maxKg: 20, stepKg: 2 };
		d.bench = { on: true, incline: false };
		d.pullupBar = true;
		d.bands = BAND_CHOICES.slice(0, 2).map((b) => ({ ...b }));
		d.kettlebell = { on: true, weightsKg: [12, 16] };
		d.barbell = true;
		d.vest = true;
		const eq = draftToEquipment(d);
		expect(draftToEquipment(equipmentToDraft(eq))).toEqual(eq);
	});

	it('toggles bands and weights', () => {
		const once = toggleBand([], BAND_CHOICES[0]);
		expect(once).toHaveLength(1);
		expect(toggleBand(once, BAND_CHOICES[0])).toEqual([]);
		expect(toggleWeight([4, 8], 6)).toEqual([4, 6, 8]);
		expect(toggleWeight([4, 8], 8)).toEqual([4]);
	});

	it('summarises the equipment in one line', () => {
		expect(equipmentSummary({ items: [] })).toBe('Poids du corps');
		const d = emptyDraft();
		d.dumbbells = { ...d.dumbbells, on: true };
		d.bench.on = true;
		expect(equipmentSummary(draftToEquipment(d))).toBe('Haltères 2 à 24 kg, banc');
	});

	it('every exercise feasible with the equipment is also feasible after a round trip', () => {
		const d = emptyDraft();
		d.dumbbells = { ...d.dumbbells, on: true };
		d.pullupBar = true;
		const eq = draftToEquipment(d);
		expect(feasibleExercises(draftToEquipment(equipmentToDraft(eq))).length).toBe(
			feasibleExercises(eq).length
		);
	});
});

describe('plate-loaded dumbbells', () => {
	it('round-trips handle and plate inventory', () => {
		const d = emptyDraft();
		d.dumbbells = {
			...d.dumbbells,
			on: true,
			mode: 'plates',
			handleKg: 2
		};
		d.plates = [
			{ kg: 1.25, count: 4 },
			{ kg: 2.5, count: 8 },
			{ kg: 0.5, count: 0 }
		];
		const eq = draftToEquipment(d);
		expect(eq.items).toEqual([
			{
				kind: 'dumbbell_adjustable',
				minKg: 2,
				maxKg: 27,
				stepKg: 0,
				count: 2,
				plates: [
					{ kg: 2.5, count: 8 },
					{ kg: 1.25, count: 4 }
				]
			}
		]);
		const back = equipmentToDraft(eq);
		expect(back.dumbbells.mode).toBe('plates');
		expect(back.dumbbells.handleKg).toBe(2);
		expect(back.dumbbells.stepKg).toBe(emptyDraft().dumbbells.stepKg);
		expect(back.plates).toEqual([
			{ kg: 2.5, count: 8 },
			{ kg: 1.25, count: 4 }
		]);
		expect(dumbbellLoads(d)).toEqual([2, 4.5, 7, 9.5, 12, 14.5]);
		expect(equipmentSummary(eq)).toBe('Haltères à disques (poignée 2\u00a0kg)');
	});
});

describe('barbell', () => {
	it('keeps the entered bar weight and plate counts through a round trip', () => {
		const eq = {
			items: [
				{
					kind: 'barbell' as const,
					barKg: 7.5,
					plates: [
						{ kg: 20, count: 4 },
						{ kg: 2, count: 2 }
					]
				}
			]
		};
		const d = equipmentToDraft(eq);
		expect(d.bar).toEqual({ kg: 7.5 });
		expect(d.plates).toEqual(eq.items[0].plates);
		expect(draftToEquipment(d)).toEqual(eq);
	});

	it('defaults to a 20 kg bar and offers 2 kg plates', () => {
		const d = emptyDraft();
		d.barbell = true;
		expect(draftToEquipment(d).items).toEqual([
			{ kind: 'barbell', barKg: 20, plates: DEFAULT_PLATES }
		]);
		expect(PLATE_CHOICES).toContain(2);
		expect(DEFAULT_PLATES.map((p) => p.kg)).toEqual([10, 5, 2.5, 1.25, 0.5]);
	});

	it('drops empty plate rows and sorts heaviest first', () => {
		const d = emptyDraft();
		d.barbell = true;
		d.bar = { kg: 15 };
		d.plates = [
			{ kg: 2, count: 2 },
			{ kg: 5, count: 0 },
			{ kg: 20, count: 2 }
		];
		expect(draftToEquipment(d).items[0]).toEqual({
			kind: 'barbell',
			barKg: 15,
			plates: [
				{ kg: 20, count: 2 },
				{ kg: 2, count: 2 }
			]
		});
	});
});

describe('shared plates', () => {
	const draft = () => {
		const d = emptyDraft();
		d.dumbbells = { ...d.dumbbells, on: true, mode: 'plates', handleKg: 2, maxPlateKg: 2.5 };
		d.barbell = true;
		d.curlBar = { on: true, kg: 7 };
		d.plates = [
			{ kg: 15, count: 2 },
			{ kg: 5, count: 2 },
			{ kg: 2.5, count: 4 }
		];
		return d;
	};
	const ex = (id: string) => exerciseById(id)!;

	it('keeps the plates too big for a handle on the bars only', () => {
		const d = draft();
		expect(dumbbellLoads(d)).toEqual([2, 7]);
		const eq = draftToEquipment(d);
		expect(
			Math.max(
				...achievableLoads(eq, ex('barbell-back-squat')).map((l) =>
					l.kind === 'barbell' ? l.totalKg : 0
				)
			)
		).toBe(70);
		expect(draftToEquipment(equipmentToDraft(eq))).toEqual(eq);
	});

	it('merges the separate stocks of an older journal, without adding them up', () => {
		const old = {
			items: [
				{
					kind: 'dumbbell_adjustable' as const,
					minKg: 2,
					maxKg: 12,
					stepKg: 0,
					count: 2 as const,
					plates: [{ kg: 2.5, count: 4 }]
				},
				{
					kind: 'barbell' as const,
					barKg: 20,
					plates: [
						{ kg: 10, count: 2 },
						{ kg: 2.5, count: 2 }
					]
				}
			]
		};
		expect(hasSplitStock(old)).toBe(true);
		const d = equipmentToDraft(old);
		expect(d.plates).toEqual([
			{ kg: 10, count: 2 },
			{ kg: 2.5, count: 4 }
		]);
		expect(d.dumbbells.maxPlateKg).toBe(2.5);
		expect(hasSplitStock(draftToEquipment(d))).toBe(false);
	});

	it('uses the curl bar for curls and never for a squat, each with its own weight', () => {
		const eq = draftToEquipment(draft());
		const base = (e: typeof eq, id: string) => loadingContext(e, 'barbell', true, ex(id))?.baseKg;
		expect([base(eq, 'barbell-curl'), base(eq, 'barbell-back-squat')]).toEqual([7, 20]);
		const heavier = withBarKg(eq, 9, ex('barbell-curl'));
		expect([base(heavier, 'barbell-curl'), base(heavier, 'barbell-back-squat')]).toEqual([9, 20]);
		const curlOnly = draftToEquipment({ ...draft(), barbell: false });
		expect(achievableLoads(curlOnly, ex('barbell-back-squat'))).toEqual([]);
	});
});
