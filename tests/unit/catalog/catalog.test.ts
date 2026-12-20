import { describe, expect, it } from 'vitest';
import { MUSCLES, type Equipment } from '../../../src/lib/domain/catalog';
import {
	EXAMPLE_EQUIPMENT,
	EXERCISES,
	achievableLoads,
	availableKinds,
	exerciseById,
	feasibleExercises,
	isAtMax,
	maxLoad,
	nearestAchievable,
	nextEasier,
	nextHarder,
	variantChain
} from '../../../src/lib/catalog';

const ex = (id: string) => {
	const x = exerciseById(id);
	if (!x) throw new Error(id);
	return x;
};

describe('catalog integrity', () => {
	it('has unique kebab-case ids', () => {
		const ids = EXERCISES.map((x) => x.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
	});

	it('has about 80 exercises with a cue and a name', () => {
		expect(EXERCISES.length).toBeGreaterThanOrEqual(75);
		for (const x of EXERCISES) {
			expect(x.name.length).toBeGreaterThan(2);
			expect(x.cue.length).toBeGreaterThan(5);
			expect(x.defaultRestS).toBeGreaterThan(0);
		}
	});

	it('has valid, reciprocal, acyclic variant links', () => {
		for (const x of EXERCISES) {
			if (x.harder) {
				expect(exerciseById(x.harder), `${x.id}.harder`).toBeDefined();
				expect(ex(x.harder).easier).toBe(x.id);
			}
			if (x.easier) {
				expect(exerciseById(x.easier), `${x.id}.easier`).toBeDefined();
				expect(ex(x.easier).harder).toBe(x.id);
			}
			const seen = new Set<string>([x.id]);
			for (let n = x.harder; n; n = ex(n).harder) {
				expect(seen.has(n), `cycle at ${x.id}`).toBe(false);
				seen.add(n);
			}
		}
	});

	it('covers every muscle as primary and every pattern', () => {
		for (const x of EXERCISES) expect(x.primary.length).toBeGreaterThan(0);
		for (const m of MUSCLES) expect(EXERCISES.some((x) => x.primary.includes(m))).toBe(true);
		const patterns = new Set(EXERCISES.map((x) => x.pattern));
		expect(patterns.size).toBe(12);
	});

	it('has about 150 exercises', () => {
		expect(EXERCISES.length).toBeGreaterThanOrEqual(145);
	});

	it('requires the implement matching its load kind', () => {
		const needs: Record<string, string> = {
			dumbbell_pair: 'dumbbell_adjustable',
			dumbbell_single: 'dumbbell_adjustable',
			kettlebell: 'kettlebell',
			barbell: 'barbell',
			band: 'bands'
		};
		for (const x of EXERCISES) {
			const kind = needs[x.loadKind];
			if (kind) expect(x.requires, x.id).toContain(kind);
			else expect(x.requires, x.id).not.toContain('barbell');
		}
	});

	it('flags isometric carries and never measures bodyweight work by load', () => {
		for (const x of EXERCISES.filter((e) => e.pattern === 'carry'))
			expect(x.mode).toBe('isometric');
		for (const x of EXERCISES.filter((e) => e.loadKind === 'bodyweight_plus'))
			expect(x.mode, x.id).not.toBe('load_reps');
	});

	it('includes isometric core holds', () => {
		for (const id of ['plank', 'side-plank', 'hollow-hold']) expect(ex(id).mode).toBe('isometric');
	});
});

describe('feasibility', () => {
	it('has at least 60 feasible exercises with the example equipment', () => {
		expect(feasibleExercises(EXAMPLE_EQUIPMENT).length).toBeGreaterThanOrEqual(60);
	});

	it('has at least 20 exercises without any equipment', () => {
		const none = feasibleExercises({ items: [] });
		expect(none.length).toBeGreaterThanOrEqual(20);
		for (const x of none) expect(x.requires).toEqual([]);
	});

	it('gives every muscle at least 4 feasible exercises with the example equipment', () => {
		const feasible = feasibleExercises(EXAMPLE_EQUIPMENT);
		for (const m of MUSCLES) {
			expect(feasible.filter((x) => x.primary.includes(m)).length, m).toBeGreaterThanOrEqual(4);
		}
	});

	it('reports available kinds', () => {
		expect(availableKinds(EXAMPLE_EQUIPMENT)).toEqual(
			new Set(['dumbbell_adjustable', 'bench', 'pullup_bar', 'bands', 'mat'])
		);
	});

	it('accepts fixed dumbbells for dumbbell exercises, only pairs for pair exercises', () => {
		const fixedPairs: Equipment = {
			items: [{ kind: 'dumbbell_fixed', weightsKg: [8], pairs: true }]
		};
		const single: Equipment = { items: [{ kind: 'dumbbell_fixed', weightsKg: [8], pairs: false }] };
		expect(feasibleExercises(fixedPairs).some((x) => x.id === 'dumbbell-curl')).toBe(true);
		expect(feasibleExercises(single).some((x) => x.id === 'dumbbell-curl')).toBe(false);
		expect(feasibleExercises(single).some((x) => x.id === 'goblet-squat')).toBe(true);
	});
});

describe('achievable loads', () => {
	it('lists adjustable dumbbell pairs 2..24 by 2', () => {
		const loads = achievableLoads(EXAMPLE_EQUIPMENT, ex('dumbbell-curl'));
		expect(loads.map((l) => (l.kind === 'implement' ? l.kg : NaN))).toEqual([
			2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24
		]);
		expect(loads.every((l) => l.kind === 'implement' && l.count === 2)).toBe(true);
		expect(maxLoad(EXAMPLE_EQUIPMENT, ex('dumbbell-curl'))).toEqual({
			kind: 'implement',
			kg: 24,
			count: 2
		});
		expect(
			isAtMax(EXAMPLE_EQUIPMENT, ex('dumbbell-curl'), { kind: 'implement', kg: 24, count: 2 })
		).toBe(true);
		expect(
			isAtMax(EXAMPLE_EQUIPMENT, ex('dumbbell-curl'), { kind: 'implement', kg: 22, count: 2 })
		).toBe(false);
	});

	it('lists fixed dumbbells and kettlebells sorted', () => {
		const eq: Equipment = {
			items: [
				{ kind: 'dumbbell_fixed', weightsKg: [10, 5, 7.5], pairs: true },
				{ kind: 'kettlebell', weightsKg: [16, 8] }
			]
		};
		expect(
			achievableLoads(eq, ex('hammer-curl')).map((l) => l.kind === 'implement' && l.kg)
		).toEqual([5, 7.5, 10]);
		expect(
			achievableLoads(eq, ex('kettlebell-swing')).map((l) => l.kind === 'implement' && l.kg)
		).toEqual([8, 16]);
	});

	it('builds plate-loaded dumbbell weights from the real plate inventory', () => {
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
		const kgs = (id: string) =>
			achievableLoads(eq, ex(id)).map((l) => (l.kind === 'implement' ? l.kg : NaN));
		// Pair: plates shared by two dumbbells, symmetric -> per side {0,2.5,5}+{0,1.25}+{0,0.5}.
		expect(kgs('dumbbell-curl')).toEqual([2, 3, 4.5, 5.5, 7, 8, 9.5, 10.5, 12, 13, 14.5, 15.5]);
		// Single: one dumbbell may take every plate.
		const single = kgs('goblet-squat');
		expect(single[0]).toBe(2);
		expect(single[single.length - 1]).toBe(2 + 20 + 5 + 2);
		expect(single).toContain(11.5);
		expect(single).not.toContain(11);
	});

	it('builds symmetric barbell totals from plates', () => {
		const eq: Equipment = {
			items: [
				{
					kind: 'barbell',
					barKg: 20,
					plates: [
						{ kg: 10, count: 2 },
						{ kg: 5, count: 2 },
						{ kg: 2.5, count: 4 }
					]
				}
			]
		};
		const totals = achievableLoads(eq, ex('barbell-row')).map((l) =>
			l.kind === 'barbell' ? l.totalKg : NaN
		);
		// per side: {0,10} + {0,5} + {0,2.5,5}
		const sides = new Set<number>();
		for (const a of [0, 10])
			for (const b of [0, 5]) for (const c of [0, 2.5, 5]) sides.add(a + b + c);
		const expected = [...sides].map((s) => 20 + 2 * s).sort((x, y) => x - y);
		expect(totals).toEqual(expected);
		expect(totals[0]).toBe(20);
		expect(totals[totals.length - 1]).toBe(60);
		for (const t of totals) expect((t - 20) % 5).toBe(0);
	});

	it('lists band levels by resistance and bodyweight loads', () => {
		expect(achievableLoads(EXAMPLE_EQUIPMENT, ex('band-curl'))).toEqual([
			{ kind: 'band', levelId: 'yellow' },
			{ kind: 'band', levelId: 'red' },
			{ kind: 'band', levelId: 'black' }
		]);
		expect(achievableLoads(EXAMPLE_EQUIPMENT, ex('push-up'))).toEqual([{ kind: 'none' }]);
		const vest: Equipment = { items: [{ kind: 'added_weight', weightsKg: [10, 5] }] };
		expect(achievableLoads(vest, ex('pull-up'))).toEqual([
			{ kind: 'none' },
			{ kind: 'added', kg: 5 },
			{ kind: 'added', kg: 10 }
		]);
		expect(isAtMax(EXAMPLE_EQUIPMENT, ex('push-up'), { kind: 'none' })).toBe(true);
		expect(maxLoad(EXAMPLE_EQUIPMENT, ex('barbell-row'))).toBeNull();
	});

	it('finds the nearest achievable load', () => {
		const curl = ex('dumbbell-curl');
		const kgOf = (l: ReturnType<typeof nearestAchievable>) =>
			l && l.kind === 'implement' ? l.kg : null;
		expect(kgOf(nearestAchievable(EXAMPLE_EQUIPMENT, curl, 13, 'down'))).toBe(12);
		expect(kgOf(nearestAchievable(EXAMPLE_EQUIPMENT, curl, 13, 'up'))).toBe(14);
		expect(kgOf(nearestAchievable(EXAMPLE_EQUIPMENT, curl, 13, 'nearest'))).toBe(12);
		expect(kgOf(nearestAchievable(EXAMPLE_EQUIPMENT, curl, 14.9, 'nearest'))).toBe(14);
		expect(nearestAchievable(EXAMPLE_EQUIPMENT, curl, 1, 'down')).toBeNull();
		expect(nearestAchievable(EXAMPLE_EQUIPMENT, curl, 30, 'up')).toBeNull();
		expect(kgOf(nearestAchievable(EXAMPLE_EQUIPMENT, curl, 30, 'nearest'))).toBe(24);
	});
});

describe('variants', () => {
	it('walks the push-up chain from easiest to hardest', () => {
		const chain = variantChain('push-up');
		expect(chain[0]).toBe('knee-push-up');
		expect(chain).toContain('archer-push-up');
		expect(chain.indexOf('push-up')).toBeLessThan(chain.indexOf('feet-elevated-push-up'));
		expect(variantChain('archer-push-up')).toEqual(chain);
	});

	it('exposes next harder and easier', () => {
		expect(nextHarder('push-up')).toBe('feet-elevated-push-up');
		expect(nextEasier('feet-elevated-push-up')).toBe('push-up');
		expect(nextEasier('knee-push-up')).toBeNull();
		expect(nextHarder('unknown')).toBeNull();
		expect(variantChain('unknown')).toEqual([]);
		expect(variantChain('lateral-raise')).toEqual(['lateral-raise']);
	});

	it('includes the squat chain through pistol', () => {
		expect(variantChain('goblet-squat')).toEqual([
			'chair-squat',
			'air-squat',
			'goblet-squat',
			'bulgarian-split-squat',
			'assisted-pistol-squat',
			'pistol-squat'
		]);
	});
});
