import { isFeasible } from '$lib/catalog/equipment';
import type { Equipment, EquipmentKind, Exercise, Muscle, ProgressionRung } from '$lib/domain';

export const MODE_LABEL: Record<Exercise['mode'], string> = {
	load_reps: 'Chargé',
	bodyweight_reps: 'Poids du corps',
	isometric: 'Isométrique'
};

export const EQUIPMENT_LABEL: Record<EquipmentKind, string> = {
	dumbbell_adjustable: 'Haltères',
	dumbbell_fixed: 'Haltères',
	kettlebell: 'Kettlebell',
	barbell: 'Barre et disques',
	bench: 'Banc',
	pullup_bar: 'Barre de traction',
	bands: 'Élastiques',
	added_weight: 'Lest',
	mat: 'Tapis'
};

/** What the coach makes harder, read after « Progresse ». */
export const RUNG_LABEL: Record<ProgressionRung, string> = {
	load: 'en poids',
	reps: 'en reps',
	tempo: 'en tempo',
	pause: 'en pauses',
	variant: 'variante',
	unilateral: 'un côté'
};

/** "Chargé", "Poids du corps · unilatéral". */
export function modeText(ex: Pick<Exercise, 'mode' | 'unilateral'>): string {
	return ex.unilateral ? `${MODE_LABEL[ex.mode]} · unilatéral` : MODE_LABEL[ex.mode];
}

export function equipmentText(ex: Pick<Exercise, 'requires'>): string {
	if (ex.requires.length === 0) return 'Aucun (poids du corps)';
	return [...new Set(ex.requires.map((k) => EQUIPMENT_LABEL[k]))].join(', ');
}

const plain = (s: string): string =>
	s
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();

export interface LibraryFilter {
	query: string;
	/** « Faisable chez moi ». */
	feasibleOnly: boolean;
	/** Any of these muscles (primary); empty = all. */
	muscles: ReadonlySet<Muscle>;
}

/** Catalog filtered by search text, equipment and muscles, sorted by name. */
export function filterLibrary(
	catalog: readonly Exercise[],
	equipment: Equipment,
	f: LibraryFilter
): Exercise[] {
	const q = plain(f.query.trim());
	return catalog
		.filter(
			(x) =>
				(!f.feasibleOnly || isFeasible(equipment, x)) &&
				(f.muscles.size === 0 || x.primary.some((m) => f.muscles.has(m))) &&
				(q === '' || plain(x.name).includes(q))
		)
		.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
