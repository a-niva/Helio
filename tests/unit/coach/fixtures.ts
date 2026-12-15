import type { Equipment, Exercise } from '../../../src/lib/domain';

function ex(
	p: Partial<Exercise> & Pick<Exercise, 'id' | 'name' | 'primary' | 'pattern' | 'mode' | 'loadKind'>
): Exercise {
	return {
		secondary: [],
		unilateral: false,
		requires: [],
		easier: null,
		harder: null,
		defaultRestS: 90,
		cue: '',
		...p
	};
}

export const CATALOG: Exercise[] = [
	ex({
		id: 'goblet-squat',
		name: 'Squat goblet',
		primary: ['quads'],
		secondary: ['glutes_hams'],
		pattern: 'squat',
		mode: 'load_reps',
		loadKind: 'dumbbell_single',
		requires: ['dumbbell_adjustable'],
		harder: 'bulgarian-split-squat',
		defaultRestS: 120
	}),
	ex({
		id: 'bulgarian-split-squat',
		name: 'Squat bulgare',
		primary: ['quads'],
		secondary: ['glutes_hams'],
		pattern: 'lunge',
		mode: 'load_reps',
		loadKind: 'dumbbell_pair',
		unilateral: true,
		requires: ['dumbbell_adjustable', 'bench'],
		easier: 'goblet-squat',
		defaultRestS: 120
	}),
	ex({
		id: 'db-bench-press',
		name: 'Développé couché haltères',
		primary: ['chest'],
		secondary: ['triceps', 'shoulders'],
		pattern: 'push_horizontal',
		mode: 'load_reps',
		loadKind: 'dumbbell_pair',
		requires: ['dumbbell_adjustable', 'bench'],
		defaultRestS: 120
	}),
	ex({
		id: 'push-up',
		name: 'Pompes',
		primary: ['chest'],
		secondary: ['triceps', 'shoulders'],
		pattern: 'push_horizontal',
		mode: 'bodyweight_reps',
		loadKind: 'bodyweight',
		harder: 'feet-elevated-push-up',
		defaultRestS: 90
	}),
	ex({
		id: 'feet-elevated-push-up',
		name: 'Pompes pieds surélevés',
		primary: ['chest'],
		secondary: ['triceps', 'shoulders'],
		pattern: 'push_horizontal',
		mode: 'bodyweight_reps',
		loadKind: 'bodyweight',
		easier: 'push-up',
		harder: 'archer-push-up',
		requires: ['bench'],
		defaultRestS: 90
	}),
	ex({
		id: 'archer-push-up',
		name: 'Pompes archer',
		primary: ['chest'],
		secondary: ['triceps'],
		pattern: 'push_horizontal',
		mode: 'bodyweight_reps',
		loadKind: 'bodyweight',
		easier: 'feet-elevated-push-up',
		defaultRestS: 90
	}),
	ex({
		id: 'one-arm-row',
		name: 'Rowing un bras',
		primary: ['back'],
		secondary: ['biceps'],
		pattern: 'pull_horizontal',
		mode: 'load_reps',
		loadKind: 'dumbbell_single',
		unilateral: true,
		requires: ['dumbbell_adjustable'],
		harder: 'renegade-row',
		defaultRestS: 90
	}),
	ex({
		id: 'renegade-row',
		name: 'Rowing renégat',
		primary: ['back'],
		secondary: ['biceps', 'core'],
		pattern: 'pull_horizontal',
		mode: 'load_reps',
		loadKind: 'dumbbell_pair',
		requires: ['dumbbell_adjustable'],
		easier: 'one-arm-row',
		defaultRestS: 90
	}),
	ex({
		id: 'db-shoulder-press',
		name: 'Développé militaire haltères',
		primary: ['shoulders'],
		secondary: ['triceps'],
		pattern: 'push_vertical',
		mode: 'load_reps',
		loadKind: 'dumbbell_pair',
		requires: ['dumbbell_adjustable'],
		defaultRestS: 120
	}),
	ex({
		id: 'lateral-raise',
		name: 'Élévations latérales',
		primary: ['shoulders'],
		pattern: 'isolation',
		mode: 'load_reps',
		loadKind: 'dumbbell_pair',
		requires: ['dumbbell_adjustable'],
		defaultRestS: 60
	}),
	ex({
		id: 'band-lateral-raise',
		name: 'Élévations latérales élastique',
		primary: ['shoulders'],
		pattern: 'isolation',
		mode: 'load_reps',
		loadKind: 'band',
		requires: ['bands'],
		defaultRestS: 60
	}),
	ex({
		id: 'romanian-deadlift',
		name: 'Soulevé de terre roumain',
		primary: ['glutes_hams'],
		secondary: ['back'],
		pattern: 'hinge',
		mode: 'load_reps',
		loadKind: 'dumbbell_pair',
		requires: ['dumbbell_adjustable'],
		defaultRestS: 120
	}),
	ex({
		id: 'glute-bridge',
		name: 'Pont fessier',
		primary: ['glutes_hams'],
		pattern: 'hinge',
		mode: 'bodyweight_reps',
		loadKind: 'bodyweight',
		requires: ['mat'],
		defaultRestS: 60
	}),
	ex({
		id: 'biceps-curl',
		name: 'Curl biceps',
		primary: ['biceps'],
		pattern: 'isolation',
		mode: 'load_reps',
		loadKind: 'dumbbell_pair',
		requires: ['dumbbell_adjustable'],
		defaultRestS: 60
	}),
	ex({
		id: 'triceps-extension',
		name: 'Extension triceps',
		primary: ['triceps'],
		pattern: 'isolation',
		mode: 'load_reps',
		loadKind: 'dumbbell_single',
		requires: ['dumbbell_adjustable'],
		defaultRestS: 60
	}),
	ex({
		id: 'plank',
		name: 'Gainage',
		primary: ['core'],
		pattern: 'core_anti_extension',
		mode: 'isometric',
		loadKind: 'bodyweight',
		requires: ['mat'],
		harder: 'plank-reach',
		defaultRestS: 60
	}),
	ex({
		id: 'plank-reach',
		name: 'Gainage avec tapes',
		primary: ['core'],
		pattern: 'core_anti_extension',
		mode: 'isometric',
		loadKind: 'bodyweight',
		requires: ['mat'],
		easier: 'plank',
		defaultRestS: 60
	})
];

export function equipmentWith(maxKg: number): Equipment {
	return {
		items: [
			{ kind: 'dumbbell_adjustable', minKg: 2, maxKg, stepKg: 2, count: 2 },
			{ kind: 'bench', incline: false },
			{
				kind: 'bands',
				levels: [
					{ id: 'red', label: 'rouge', approxKg: 5 },
					{ id: 'black', label: 'noir', approxKg: 12 }
				]
			},
			{ kind: 'mat' }
		]
	};
}
