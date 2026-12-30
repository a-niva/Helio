import type {
	BandLevel,
	Equipment,
	EquipmentItem,
	EquipmentKind,
	Exercise
} from '../domain/catalog';
import type { BarbellItem } from '../domain/ext-equipment';
import type { Load } from '../domain/session';
import { EXERCISES } from './exercises';

export const EXAMPLE_EQUIPMENT: Equipment = {
	items: [
		{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 24, stepKg: 2, count: 2 },
		{ kind: 'bench', incline: true },
		{ kind: 'pullup_bar' },
		{
			kind: 'bands',
			levels: [
				{ id: 'yellow', label: 'jaune', approxKg: 5 },
				{ id: 'red', label: 'rouge', approxKg: 10 },
				{ id: 'black', label: 'noir', approxKg: 20 }
			]
		},
		{ kind: 'mat' }
	]
};

export function availableKinds(equipment: Equipment): Set<EquipmentKind> {
	return new Set(equipment.items.map((i) => i.kind));
}

function items<K extends EquipmentKind>(
	equipment: Equipment,
	kind: K
): Extract<EquipmentItem, { kind: K }>[] {
	return equipment.items.filter((i): i is Extract<EquipmentItem, { kind: K }> => i.kind === kind);
}

const g = (kg: number) => Math.round(kg * 1000);
const kg = (grams: number) => grams / 1000;

function sortedUnique(values: number[]): number[] {
	return [...new Set(values.map(g))].sort((a, b) => a - b).map(kg);
}

function adjustableRange(item: { minKg: number; maxKg: number; stepKg: number }): number[] {
	const out: number[] = [];
	const step = g(item.stepKg);
	if (step <= 0) return [item.minKg];
	for (let w = g(item.minKg); w <= g(item.maxKg); w += step) out.push(kg(w));
	return out;
}

/** Symmetric per-side sums, `share` handles splitting the inventory. */
function plateSums(plates: { kg: number; count: number }[], share: number): number[] {
	let sums = new Set<number>([0]);
	for (const plate of plates) {
		const pairs = Math.floor(plate.count / (2 * share));
		const next = new Set<number>();
		for (const s of sums) for (let n = 0; n <= pairs; n++) next.add(s + n * 2 * g(plate.kg));
		sums = next;
	}
	return [...sums];
}

/** Weights of one adjustable dumbbell; `pair` when both hands are loaded at once. */
export function adjustableDumbbellWeights(
	item: Extract<EquipmentItem, { kind: 'dumbbell_adjustable' }>,
	pair: boolean
): number[] {
	if (!item.plates) return adjustableRange(item);
	const share = pair ? item.count : 1;
	return sortedUnique(plateSums(item.plates, share).map((s) => kg(g(item.minKg) + s)));
}

/**
 * Plates to put on each side of one plate-loaded handle to reach `targetKg`, fewest plates first,
 * within the inventory (`pair`: both handles loaded alike). Null when unreachable.
 */
export function plateComposition(
	item: Extract<EquipmentItem, { kind: 'dumbbell_adjustable' }>,
	targetKg: number,
	pair: boolean
): { n: number; kg: number }[] | null {
	if (!item.plates) return null;
	const side = g(targetKg) - g(item.minKg);
	if (side < 0 || side % 2 !== 0) return null;
	const share = pair ? item.count : 1;
	const sizes = item.plates
		.map((p) => ({ g: g(p.kg), max: Math.floor(p.count / (2 * share)) }))
		.filter((p) => p.g > 0 && p.max > 0)
		.sort((a, b) => b.g - a.g);
	let best: number[] | null = null;
	const counts: number[] = [];
	const walk = (i: number, rest: number, used: number) => {
		if (rest === 0) {
			if (!best || used < best.reduce((a, b) => a + b, 0)) best = [...counts];
			return;
		}
		if (i === sizes.length) return;
		for (let n = Math.min(sizes[i].max, Math.floor(rest / sizes[i].g)); n >= 0; n--) {
			counts[i] = n;
			walk(i + 1, rest - n * sizes[i].g, used + n);
		}
		counts[i] = 0;
	};
	walk(0, side / 2, 0);
	if (!best) return null;
	const found: number[] = best;
	return sizes.flatMap((s, i) => (found[i] ? [{ n: found[i], kg: kg(s.g) }] : []));
}

function dumbbellWeights(equipment: Equipment, pair: boolean): number[] {
	const out: number[] = [];
	for (const d of items(equipment, 'dumbbell_adjustable')) {
		if (!pair || d.count === 2) out.push(...adjustableDumbbellWeights(d, pair));
	}
	for (const d of items(equipment, 'dumbbell_fixed')) {
		if (!pair || d.pairs) out.push(...d.weightsKg);
	}
	return sortedUnique(out);
}

/** Exercises done with the curl bar when there is one. */
const CURL_BAR_EXERCISES: ReadonlySet<string> = new Set([
	'barbell-curl',
	'barbell-skull-crusher',
	'upright-row'
]);

/** The bar an exercise is done with; null when none suits it (no squat with a curl bar). */
export function barFor(
	equipment: Equipment,
	exercise: Pick<Exercise, 'id'> | undefined
): BarbellItem | null {
	const bars = items(equipment, 'barbell') as BarbellItem[];
	const straight = bars.find((b) => b.role !== 'curl') ?? null;
	const curl = bars.find((b) => b.role === 'curl') ?? null;
	return exercise && CURL_BAR_EXERCISES.has(exercise.id) ? (curl ?? straight) : straight;
}

function barbellTotals(item: Extract<EquipmentItem, { kind: 'barbell' }>): number[] {
	let sums = new Set<number>([0]);
	for (const plate of item.plates) {
		const pairs = Math.floor(plate.count / 2);
		const next = new Set<number>();
		for (const s of sums) for (let n = 0; n <= pairs; n++) next.add(s + n * 2 * g(plate.kg));
		sums = next;
	}
	return [...sums].map((s) => kg(g(item.barKg) + s)).sort((a, b) => a - b);
}

function sortedBands(equipment: Equipment): BandLevel[] {
	return items(equipment, 'bands')
		.flatMap((b) => b.levels)
		.sort((a, b) => a.approxKg - b.approxKg);
}

/** Loads reachable with this equipment for this exercise, by increasing intensity. */
export function achievableLoads(equipment: Equipment, exercise: Exercise): Load[] {
	switch (exercise.loadKind) {
		case 'dumbbell_pair':
			return dumbbellWeights(equipment, true).map((w) => ({
				kind: 'implement',
				kg: w,
				count: 2
			}));
		case 'dumbbell_single':
			return dumbbellWeights(equipment, false).map((w) => ({
				kind: 'implement',
				kg: w,
				count: 1
			}));
		case 'kettlebell':
			return sortedUnique(items(equipment, 'kettlebell').flatMap((k) => k.weightsKg)).map((w) => ({
				kind: 'implement',
				kg: w,
				count: 1
			}));
		case 'barbell': {
			const bar = barFor(equipment, exercise);
			const totals = bar ? sortedUnique(barbellTotals(bar)) : [];
			return totals.map((t) => ({ kind: 'barbell', totalKg: t }));
		}
		case 'band':
			return sortedBands(equipment).map((l) => ({ kind: 'band', levelId: l.id }));
		case 'bodyweight':
			return [{ kind: 'none' }];
		case 'bodyweight_plus': {
			const added = sortedUnique(items(equipment, 'added_weight').flatMap((a) => a.weightsKg));
			return [
				{ kind: 'none' },
				...added.filter((w) => w > 0).map((w) => ({ kind: 'added' as const, kg: w }))
			];
		}
	}
}

/** Numeric intensity of a load, in kg (band levels use their approximate equivalent). */
export function loadValueKg(equipment: Equipment, load: Load): number {
	switch (load.kind) {
		case 'none':
			return 0;
		case 'implement':
		case 'added':
			return load.kg;
		case 'barbell':
			return load.totalKg;
		case 'band':
			return sortedBands(equipment).find((l) => l.id === load.levelId)?.approxKg ?? 0;
	}
}

export function maxLoad(equipment: Equipment, exercise: Exercise): Load | null {
	const loads = achievableLoads(equipment, exercise);
	return loads.length > 0 ? loads[loads.length - 1] : null;
}

/** True when no heavier load exists (always true for pure bodyweight exercises). */
export function isAtMax(equipment: Equipment, exercise: Exercise, load: Load): boolean {
	const max = maxLoad(equipment, exercise);
	if (!max) return true;
	return loadValueKg(equipment, load) >= loadValueKg(equipment, max);
}

export function nearestAchievable(
	equipment: Equipment,
	exercise: Exercise,
	targetKg: number,
	direction: 'down' | 'up' | 'nearest'
): Load | null {
	const loads = achievableLoads(equipment, exercise);
	let best: Load | null = null;
	let bestDiff = Infinity;
	for (const load of loads) {
		const diff = loadValueKg(equipment, load) - targetKg;
		if (direction === 'down' && diff > 1e-9) continue;
		if (direction === 'up' && diff < -1e-9) continue;
		// Strict comparison keeps the lower load on ties.
		if (Math.abs(diff) < bestDiff - 1e-9) {
			best = load;
			bestDiff = Math.abs(diff);
		}
	}
	return best;
}

function hasRequiredKind(equipment: Equipment, kinds: Set<EquipmentKind>, kind: EquipmentKind) {
	if (kind === 'dumbbell_adjustable') {
		return kinds.has('dumbbell_adjustable') || kinds.has('dumbbell_fixed');
	}
	return kinds.has(kind);
}

export function isFeasible(equipment: Equipment, exercise: Exercise): boolean {
	const kinds = availableKinds(equipment);
	if (!exercise.requires.every((k) => hasRequiredKind(equipment, kinds, k))) return false;
	if (exercise.loadKind === 'bodyweight' || exercise.loadKind === 'bodyweight_plus') return true;
	return achievableLoads(equipment, exercise).length > 0;
}

export function feasibleExercises(
	equipment: Equipment,
	catalog: readonly Exercise[] = EXERCISES
): Exercise[] {
	return catalog.filter((x) => isFeasible(equipment, x));
}
