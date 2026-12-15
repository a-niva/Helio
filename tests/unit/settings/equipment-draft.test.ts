import { describe, expect, it } from 'vitest';
import { feasibleExercises } from '$lib/catalog';
import {
	BAND_CHOICES,
	draftToEquipment,
	dumbbellLoads,
	emptyDraft,
	equipmentSummary,
	equipmentToDraft,
	feasibleCount,
	toggleBand,
	toggleWeight
} from '$lib/settings';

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
