/** Pure maths of a plate-loaded bar (or dumbbell handle): one side is drawn, both are loaded. */
import { barFor } from '$lib/catalog/equipment';
import type { Equipment, EquipmentItem, Exercise } from '$lib/domain';
import type { BarbellItem } from '$lib/domain/ext-equipment';

export type LoaderMode = 'barbell' | 'dumbbell';

/** Plates offered by the loader, heaviest first. */
export const PLATE_SIZES: readonly number[] = [20, 15, 10, 5, 2.5, 2, 1.25];
export const BAR_SHORTCUTS: readonly number[] = [7, 10, 15, 20];
export const BAR_STEP_KG = 0.5;
export const BAR_MAX_KG = 40;

export interface PlateStock {
	kg: number;
	count: number;
}

export interface LoadingContext {
	/** Bare bar, or empty dumbbell handle. */
	baseKg: number;
	/** Plates available for one side. */
	stock: PlateStock[];
	/** « Barre », « Barre curl » or « Poignée ». */
	name: string;
}

const g = (kg: number) => Math.round(kg * 1000);
const fromG = (grams: number) => grams / 1000;

export function sideKg(side: readonly number[]): number {
	return fromG(side.reduce((s, kg) => s + g(kg), 0));
}

export function totalFromSide(baseKg: number, side: readonly number[]): number {
	return fromG(g(baseKg) + 2 * g(sideKg(side)));
}

/** `count` is what is owned in total; `share` splits it between handles loaded alike. */
export function perSideStock(plates: readonly PlateStock[], share = 1): PlateStock[] {
	return plates
		.map((p) => ({ kg: p.kg, count: Math.floor(p.count / (2 * share)) }))
		.sort((a, b) => b.kg - a.kg);
}

export function remaining(
	stock: readonly PlateStock[],
	side: readonly number[],
	kg: number
): number {
	const owned = stock.filter((p) => g(p.kg) === g(kg)).reduce((s, p) => s + p.count, 0);
	return owned - side.filter((x) => g(x) === g(kg)).length;
}

/** Plates stay sorted heaviest first, as they are loaded. Unchanged when out of stock. */
export function addPlate(
	side: readonly number[],
	kg: number,
	stock: readonly PlateStock[]
): number[] {
	if (remaining(stock, side, kg) <= 0) return [...side];
	return [...side, kg].sort((a, b) => b - a);
}

export function removePlate(side: readonly number[], index: number): number[] {
	return side.filter((_, i) => i !== index);
}

/**
 * Fewest plates of one side reaching `totalKg`; when it cannot be loaded, the closest total below
 * (never under the bare base).
 */
export function decompose(
	totalKg: number,
	baseKg: number,
	stock: readonly PlateStock[]
): { side: number[]; totalKg: number; exact: boolean } {
	const limit = Math.floor((g(totalKg) - g(baseKg)) / 2);
	let sums = new Map<number, number[]>([[0, []]]);
	for (const plate of [...stock].sort((a, b) => b.kg - a.kg)) {
		const size = g(plate.kg);
		if (size <= 0) continue;
		const next = new Map(sums);
		for (const [sum, side] of sums) {
			for (let n = 1; n <= plate.count && sum + n * size <= limit; n++) {
				const found = next.get(sum + n * size);
				if (!found || side.length + n < found.length)
					next.set(sum + n * size, [...side, ...Array<number>(n).fill(plate.kg)]);
			}
		}
		sums = next;
	}
	let best = 0;
	for (const sum of sums.keys()) if (sum > best) best = sum;
	const side = [...(sums.get(best) as number[])].sort((a, b) => b - a);
	const reached = totalFromSide(baseKg, side);
	return { side, totalKg: reached, exact: g(reached) === g(totalKg) };
}

type Adjustable = Extract<EquipmentItem, { kind: 'dumbbell_adjustable' }>;

/**
 * `pair` (dumbbells only): both hands hold the same load, so the plates are shared between them.
 * Null when the equipment has nothing to load in this mode.
 */
export function loadingContext(
	equipment: Equipment,
	mode: LoaderMode,
	pair = true,
	exercise?: Pick<Exercise, 'id'>
): LoadingContext | null {
	if (mode === 'barbell') {
		const bar = barFor(equipment, exercise);
		return bar
			? {
					baseKg: bar.barKg,
					stock: perSideStock(bar.plates),
					name: bar.role === 'curl' ? 'Barre curl' : 'Barre'
				}
			: null;
	}
	const handle = equipment.items.find(
		(i): i is Adjustable => i.kind === 'dumbbell_adjustable' && !!i.plates
	);
	if (!handle?.plates) return null;
	return {
		baseKg: handle.minKg,
		stock: perSideStock(handle.plates, pair ? handle.count : 1),
		name: 'Poignée'
	};
}

/** New weight for the bar this exercise uses; the other bar keeps its own. */
export function withBarKg(
	equipment: Equipment,
	kg: number,
	exercise?: Pick<Exercise, 'id'>
): Equipment {
	const barKg = fromG(Math.max(0, g(kg)));
	const role = barFor(equipment, exercise)?.role;
	return {
		items: equipment.items.map((i) =>
			i.kind === 'barbell' && (i as BarbellItem).role === role ? { ...i, barKg } : i
		)
	};
}

/** Drawing size of a plate in SVG units, by weight (interpolated for unusual sizes). */
const SHAPES: readonly { kg: number; height: number; width: number }[] = [
	{ kg: 0, height: 52, width: 18 },
	{ kg: 1.25, height: 68, width: 20 },
	{ kg: 2, height: 80, width: 21 },
	{ kg: 2.5, height: 90, width: 22 },
	{ kg: 5, height: 110, width: 25 },
	{ kg: 10, height: 136, width: 29 },
	{ kg: 15, height: 154, width: 33 },
	{ kg: 20, height: 170, width: 37 }
];

export function plateShape(kg: number): { height: number; width: number } {
	const last = SHAPES[SHAPES.length - 1];
	if (kg >= last.kg) return { height: last.height, width: last.width };
	const i = SHAPES.findIndex((s) => s.kg >= kg);
	const hi = SHAPES[Math.max(1, i)];
	const lo = SHAPES[Math.max(1, i) - 1];
	const t = Math.max(0, (kg - lo.kg) / (hi.kg - lo.kg));
	return {
		height: lo.height + t * (hi.height - lo.height),
		width: lo.width + t * (hi.width - lo.width)
	};
}

export const PLATE_GAP = 2;

/** Positions along the sleeve from the stop; thickness shrinks when the stack would overflow. */
export function layoutPlates(side: readonly number[], room: number) {
	const shapes = side.map((kg) => ({ kg, ...plateShape(kg) }));
	const wanted = shapes.reduce((s, p) => s + p.width + PLATE_GAP, 0);
	const scale = wanted > room ? room / wanted : 1;
	let x = 0;
	return shapes.map((p) => {
		const placed = { kg: p.kg, height: p.height, width: p.width * scale, x };
		x += (p.width + PLATE_GAP) * scale;
		return placed;
	});
}

const TOKENS: Record<number, string> = {
	20: '--plate-20',
	15: '--plate-15',
	10: '--plate-10',
	5: '--plate-5',
	2.5: '--plate-2-5',
	2: '--plate-2',
	1.25: '--plate-1-25'
};

/** Colour token of a plate; its text colour is the same name with "-ink". */
export function plateToken(kg: number): string {
	return TOKENS[kg] ?? '--plate-other';
}
