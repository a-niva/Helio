/** Exercise catalog and home equipment. All weights are in kilograms. */

export type Muscle =
	'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'glutes_hams' | 'core';

/** Fixed display order for muscle colors (never re-ordered by filters). */
export const MUSCLES: readonly Muscle[] = [
	'chest',
	'back',
	'shoulders',
	'biceps',
	'triceps',
	'quads',
	'glutes_hams',
	'core'
];

export type MovementPattern =
	| 'push_horizontal'
	| 'push_vertical'
	| 'pull_horizontal'
	| 'pull_vertical'
	| 'squat'
	| 'hinge'
	| 'lunge'
	| 'core_anti_extension'
	| 'core_rotation'
	| 'core_flexion'
	| 'isolation'
	| 'carry';

/** How a set is measured. Unilateral is an exercise flag, not a mode. */
export type SetMode = 'load_reps' | 'bodyweight_reps' | 'isometric';

/** What carries the external load of an exercise. */
export type LoadKind =
	| 'dumbbell_pair' // one dumbbell per hand, load = weight of ONE dumbbell
	| 'dumbbell_single' // one dumbbell (goblet, one-arm row), load = its weight
	| 'kettlebell'
	| 'barbell' // load = total bar + plates
	| 'band' // load = band level
	| 'bodyweight' // no external load
	| 'bodyweight_plus'; // bodyweight with optional added load (vest, belt)

export type EquipmentKind =
	| 'dumbbell_adjustable'
	| 'dumbbell_fixed'
	| 'kettlebell'
	| 'barbell'
	| 'bench'
	| 'pullup_bar'
	| 'bands'
	| 'added_weight'
	| 'mat';

export interface BandLevel {
	id: string;
	label: string; // e.g. "rouge"
	approxKg: number; // rough equivalent, used only to rank levels
}

export type EquipmentItem =
	| {
			kind: 'dumbbell_adjustable';
			minKg: number;
			maxKg: number;
			stepKg: number;
			count: 1 | 2;
			/** Plate-loaded handles: real plate inventory (all handles together); minKg is the handle weight. */
			plates?: { kg: number; count: number }[];
	  }
	| { kind: 'dumbbell_fixed'; weightsKg: number[]; pairs: boolean }
	| { kind: 'kettlebell'; weightsKg: number[] }
	| { kind: 'barbell'; barKg: number; plates: { kg: number; count: number }[] }
	| { kind: 'bench'; incline: boolean }
	| { kind: 'pullup_bar' }
	| { kind: 'bands'; levels: BandLevel[] }
	| { kind: 'added_weight'; weightsKg: number[] } // vest, dip belt
	| { kind: 'mat' };

export interface Equipment {
	items: EquipmentItem[];
}

export interface Exercise {
	id: string; // stable kebab-case, e.g. "goblet-squat"
	name: string; // French display name
	primary: Muscle[];
	secondary: Muscle[];
	pattern: MovementPattern;
	mode: SetMode;
	loadKind: LoadKind;
	unilateral: boolean; // sets are logged per side
	/** Every kind listed is required. Empty = bodyweight only. */
	requires: EquipmentKind[];
	/** Variant chain: ids of the next easier / harder exercise. */
	easier: string | null;
	harder: string | null;
	defaultRestS: number;
	/** Short French cue shown on the exercise sheet. */
	cue: string;
}

/** Rungs of the progression ladder used when load cannot increase. */
export type ProgressionRung = 'load' | 'reps' | 'tempo' | 'pause' | 'variant' | 'unilateral';
