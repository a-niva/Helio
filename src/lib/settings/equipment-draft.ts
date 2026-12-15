import { achievableLoads, feasibleExercises, EXERCISES } from '$lib/catalog';
import type { BandLevel, Equipment, EquipmentItem, Exercise } from '$lib/domain';

/** Editable view of `Equipment` used by onboarding (S01) and "Mon matériel" (S18). */

export type DumbbellMode = 'adjustable' | 'fixed';

export interface EquipmentDraft {
	dumbbells: {
		on: boolean;
		mode: DumbbellMode;
		minKg: number;
		maxKg: number;
		stepKg: number;
		fixedKg: number[];
	};
	bench: { on: boolean; incline: boolean };
	pullupBar: boolean;
	bands: BandLevel[];
	kettlebell: { on: boolean; weightsKg: number[] };
	barbell: boolean;
	vest: boolean;
}

export const BAND_CHOICES: readonly BandLevel[] = [
	{ id: 'light', label: 'Légère', approxKg: 5 },
	{ id: 'medium', label: 'Moyenne', approxKg: 10 },
	{ id: 'strong', label: 'Forte', approxKg: 20 }
];

/** Token used for the color dot of each standard band. */
export const BAND_TOKEN: Record<string, string> = {
	light: '--m-2',
	medium: '--m-1',
	strong: '--m-3'
};

export const FIXED_DUMBBELL_CHOICES: readonly number[] = [
	2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22.5, 24, 26, 28, 30, 32, 35, 40
];
export const KETTLEBELL_CHOICES: readonly number[] = [4, 6, 8, 10, 12, 16, 20, 24, 28, 32];
export const DEFAULT_PLATES = [
	{ kg: 10, count: 2 },
	{ kg: 5, count: 2 },
	{ kg: 2.5, count: 2 },
	{ kg: 1.25, count: 2 }
];
export const BAR_KG = 20;
export const VEST_KG = [5, 10];

export function emptyDraft(): EquipmentDraft {
	return {
		dumbbells: { on: false, mode: 'adjustable', minKg: 2, maxKg: 24, stepKg: 2, fixedKg: [] },
		bench: { on: false, incline: true },
		pullupBar: false,
		bands: [],
		kettlebell: { on: false, weightsKg: [8, 12, 16] },
		barbell: false,
		vest: false
	};
}

const round = (n: number) => Math.round(n * 1000) / 1000;
const sortUnique = (a: number[]) => [...new Set(a.map(round))].sort((x, y) => x - y);

export function draftToEquipment(d: EquipmentDraft): Equipment {
	const items: EquipmentItem[] = [];
	if (d.dumbbells.on) {
		if (d.dumbbells.mode === 'adjustable') {
			const { minKg, maxKg, stepKg } = d.dumbbells;
			items.push({
				kind: 'dumbbell_adjustable',
				minKg,
				maxKg: Math.max(minKg, maxKg),
				stepKg: Math.max(0.5, stepKg),
				count: 2
			});
		} else if (d.dumbbells.fixedKg.length > 0) {
			items.push({
				kind: 'dumbbell_fixed',
				weightsKg: sortUnique(d.dumbbells.fixedKg),
				pairs: true
			});
		}
	}
	if (d.bench.on) items.push({ kind: 'bench', incline: d.bench.incline });
	if (d.pullupBar) items.push({ kind: 'pullup_bar' });
	if (d.bands.length > 0)
		items.push({ kind: 'bands', levels: [...d.bands].sort((a, b) => a.approxKg - b.approxKg) });
	if (d.kettlebell.on && d.kettlebell.weightsKg.length > 0)
		items.push({ kind: 'kettlebell', weightsKg: sortUnique(d.kettlebell.weightsKg) });
	if (d.barbell) items.push({ kind: 'barbell', barKg: BAR_KG, plates: DEFAULT_PLATES });
	if (d.vest) items.push({ kind: 'added_weight', weightsKg: VEST_KG });
	return { items };
}

export function equipmentToDraft(eq: Equipment | null): EquipmentDraft {
	const d = emptyDraft();
	if (!eq) return d;
	for (const it of eq.items) {
		switch (it.kind) {
			case 'dumbbell_adjustable':
				d.dumbbells = {
					...d.dumbbells,
					on: true,
					mode: 'adjustable',
					minKg: it.minKg,
					maxKg: it.maxKg,
					stepKg: it.stepKg
				};
				break;
			case 'dumbbell_fixed':
				// An adjustable item wins when both exist: the draft edits one kind at a time.
				if (!(d.dumbbells.on && d.dumbbells.mode === 'adjustable'))
					d.dumbbells = { ...d.dumbbells, on: true, mode: 'fixed', fixedKg: [...it.weightsKg] };
				break;
			case 'bench':
				d.bench = { on: true, incline: it.incline };
				break;
			case 'pullup_bar':
				d.pullupBar = true;
				break;
			case 'bands':
				d.bands = [...it.levels];
				break;
			case 'kettlebell':
				d.kettlebell = { on: true, weightsKg: [...it.weightsKg] };
				break;
			case 'barbell':
				d.barbell = true;
				break;
			case 'added_weight':
				d.vest = true;
				break;
			case 'mat':
				break;
		}
	}
	return d;
}

export function feasibleCount(eq: Equipment): number {
	return feasibleExercises(eq).length;
}

const DUMBBELL_STUB = EXERCISES.find((x) => x.loadKind === 'dumbbell_pair') as Exercise;

/** Weight of one dumbbell for each reachable load, in kg. */
export function dumbbellLoads(d: EquipmentDraft): number[] {
	if (!d.dumbbells.on) return [];
	const eq = draftToEquipment({ ...d, bands: [], kettlebell: { on: false, weightsKg: [] } });
	return achievableLoads(eq, DUMBBELL_STUB).flatMap((l) => (l.kind === 'implement' ? [l.kg] : []));
}

export function toggleBand(bands: BandLevel[], level: BandLevel): BandLevel[] {
	return bands.some((b) => b.id === level.id)
		? bands.filter((b) => b.id !== level.id)
		: [...bands, level];
}

export function toggleWeight(list: number[], kg: number): number[] {
	return list.includes(kg) ? list.filter((w) => w !== kg) : sortUnique([...list, kg]);
}

const kgText = (n: number) => String(round(n)).replace('.', ',');

/** One short line naming the equipment taken into account (S25). */
export function equipmentSummary(eq: Equipment): string {
	if (eq.items.length === 0) return 'Poids du corps';
	const parts: string[] = [];
	for (const it of eq.items) {
		switch (it.kind) {
			case 'dumbbell_adjustable':
				parts.push(`haltères ${kgText(it.minKg)} à ${kgText(it.maxKg)}\u00a0kg`);
				break;
			case 'dumbbell_fixed':
				parts.push(`haltères ${it.weightsKg.map(kgText).join(', ')}\u00a0kg`);
				break;
			case 'bench':
				parts.push('banc');
				break;
			case 'pullup_bar':
				parts.push('barre de traction');
				break;
			case 'bands':
				parts.push('élastiques');
				break;
			case 'kettlebell':
				parts.push('kettlebell');
				break;
			case 'barbell':
				parts.push('barre et disques');
				break;
			case 'added_weight':
				parts.push('gilet lesté');
				break;
			case 'mat':
				break;
		}
	}
	const text = parts.join(', ');
	return text.charAt(0).toUpperCase() + text.slice(1);
}
