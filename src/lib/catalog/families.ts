import type { Exercise, MovementPattern } from '../domain/catalog';
import type { HelioEvent } from '../domain/events';
import { FAMILY_PREFS_KEY, type FamilyId, type FamilyPrefs } from '../domain/ext-prefs';

export interface Family {
	id: FamilyId;
	title: string;
	/** A few exercise names, so the family is recognisable. */
	examples: string;
	/** Pictogram name (see `$lib/ui/Icon.svelte`). */
	icon: string;
	patterns: MovementPattern[];
}

export const FAMILIES: readonly Family[] = [
	{
		id: 'push',
		title: 'Pompes et développé',
		examples: 'pompes, développé couché, dips',
		icon: 'muscle',
		patterns: ['push_horizontal']
	},
	{
		id: 'press',
		title: 'Développé épaules',
		examples: 'développé militaire, pike push-up',
		icon: 'barbell',
		patterns: ['push_vertical']
	},
	{
		id: 'row',
		title: 'Rowing',
		examples: 'rowing haltère, rowing inversé',
		icon: 'dumbbell',
		patterns: ['pull_horizontal']
	},
	{
		id: 'pullup',
		title: 'Tractions',
		examples: 'tractions, tirage élastique',
		icon: 'pullup',
		patterns: ['pull_vertical']
	},
	{
		id: 'squat',
		title: 'Squats',
		examples: 'squat gobelet, squat bulgare',
		icon: 'legs',
		patterns: ['squat']
	},
	{
		id: 'hinge',
		title: 'Soulevés et swings',
		examples: 'soulevé de terre roumain, swing, hip thrust',
		icon: 'kettlebell',
		patterns: ['hinge']
	},
	{
		id: 'lunge',
		title: 'Fentes',
		examples: 'fentes, step-up',
		icon: 'legs',
		patterns: ['lunge']
	},
	{
		id: 'core',
		title: 'Gainage et abdos',
		examples: 'planche, crunch, rotations',
		icon: 'core',
		patterns: ['core_anti_extension', 'core_rotation', 'core_flexion']
	},
	{
		id: 'arms',
		title: 'Isolation bras et épaules',
		examples: 'curl, extension triceps, élévations latérales',
		icon: 'muscle',
		patterns: ['isolation']
	},
	{
		id: 'carry',
		title: 'Portés',
		examples: 'marche du fermier',
		icon: 'weight',
		patterns: ['carry']
	}
];

const BY_PATTERN = new Map<MovementPattern, FamilyId>(
	FAMILIES.flatMap((f) => f.patterns.map((p) => [p, f.id] as const))
);

export function familyOf(exercise: Exercise): FamilyId | undefined {
	return BY_PATTERN.get(exercise.pattern);
}

/** Last family preferences stored, empty when none. */
export function familyPrefs(events: readonly HelioEvent[]): FamilyPrefs {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type === 'SettingChanged' && e.payload.key === FAMILY_PREFS_KEY)
			return (e.payload.value ?? {}) as FamilyPrefs;
	}
	return {};
}

/** Starting affinity of an exercise from the declared preferences: liked +0.6, avoided −1. */
export function preferencePrior(prefs: FamilyPrefs, exercise: Exercise): number {
	const f = familyOf(exercise);
	const v = f ? prefs[f] : undefined;
	return v === 1 ? 0.6 : v === -1 ? -1 : 0;
}
