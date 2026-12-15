import type { BodyZone, Exercise, Muscle } from '../domain';

const BY_MUSCLE: Record<Muscle, BodyZone[]> = {
	chest: ['shoulder'],
	back: ['upper_back'],
	shoulders: ['shoulder'],
	biceps: ['elbow'],
	triceps: ['elbow'],
	quads: ['knee'],
	glutes_hams: ['hip'],
	core: ['lower_back']
};

/** Body zones an exercise loads. Not a diagnosis: a coarse mapping to apply prudence. */
export function zonesOf(ex: Exercise): BodyZone[] {
	const z = new Set<BodyZone>();
	switch (ex.pattern) {
		case 'push_vertical':
			z.add('shoulder').add('elbow');
			break;
		case 'push_horizontal':
			z.add('shoulder').add('elbow').add('wrist');
			break;
		case 'pull_horizontal':
		case 'pull_vertical':
			z.add('elbow').add('upper_back').add('shoulder');
			break;
		case 'squat':
			z.add('knee').add('hip').add('lower_back');
			break;
		case 'lunge':
			z.add('knee').add('hip').add('ankle');
			break;
		case 'hinge':
			z.add('lower_back').add('hip');
			break;
		case 'carry':
			z.add('wrist').add('lower_back').add('shoulder');
			break;
		case 'core_anti_extension':
		case 'core_rotation':
		case 'core_flexion':
			z.add('lower_back');
			break;
		case 'isolation':
			break;
	}
	for (const m of ex.primary) for (const b of BY_MUSCLE[m]) z.add(b);
	return [...z];
}

export const ZONE_LABEL: Record<BodyZone, string> = {
	shoulder: 'épaule',
	elbow: 'coude',
	wrist: 'poignet',
	lower_back: 'bas du dos',
	upper_back: 'haut du dos',
	neck: 'nuque',
	hip: 'hanche',
	knee: 'genou',
	ankle: 'cheville',
	other: 'zone signalée'
};

export const MUSCLE_LABEL: Record<Muscle, string> = {
	chest: 'Pectoraux',
	back: 'Dos',
	shoulders: 'Épaules',
	biceps: 'Biceps',
	triceps: 'Triceps',
	quads: 'Cuisses',
	glutes_hams: 'Fessiers et ischios',
	core: 'Abdos'
};
