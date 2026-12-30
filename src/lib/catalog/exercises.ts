import type {
	Exercise,
	EquipmentKind,
	LoadKind,
	MovementPattern,
	Muscle,
	SetMode
} from '../domain/catalog';

/**
 * Convention: `requires` lists equipment kinds. 'dumbbell_adjustable' stands for
 * "any dumbbells" (adjustable or fixed); the pair/single need is given by `loadKind`.
 */
const DB: EquipmentKind = 'dumbbell_adjustable';
const BENCH: EquipmentKind = 'bench';
const BAR: EquipmentKind = 'pullup_bar';
const BANDS: EquipmentKind = 'bands';
const KB: EquipmentKind = 'kettlebell';
const BB: EquipmentKind = 'barbell';
const VEST: EquipmentKind = 'added_weight';

interface Opts {
	mode?: SetMode;
	uni?: boolean;
}

function e(
	id: string,
	name: string,
	primary: Muscle[],
	secondary: Muscle[],
	pattern: MovementPattern,
	loadKind: LoadKind,
	requires: EquipmentKind[],
	defaultRestS: number,
	cue: string,
	opts: Opts = {}
): Exercise {
	const bodyOnly = loadKind === 'bodyweight' || loadKind === 'bodyweight_plus';
	return {
		id,
		name,
		primary,
		secondary,
		pattern,
		mode: opts.mode ?? (bodyOnly ? 'bodyweight_reps' : 'load_reps'),
		loadKind,
		unilateral: opts.uni ?? false,
		requires,
		easier: null,
		harder: null,
		defaultRestS,
		cue
	};
}

const ISO: Opts = { mode: 'isometric' };
const UNI: Opts = { uni: true };

const RAW: Exercise[] = [
	// Chest / push horizontal
	e(
		'knee-push-up',
		'Pompes sur les genoux',
		['chest'],
		['triceps', 'shoulders'],
		'push_horizontal',
		'bodyweight_plus',
		[],
		75,
		'Corps aligné des genoux à la tête, poitrine près du sol.'
	),
	e(
		'incline-push-up',
		'Pompes inclinées',
		['chest'],
		['triceps', 'shoulders'],
		'push_horizontal',
		'bodyweight_plus',
		[],
		75,
		'Mains sur une table ou un banc, corps gainé en planche.'
	),
	e(
		'push-up',
		'Pompes',
		['chest'],
		['triceps', 'shoulders', 'core'],
		'push_horizontal',
		'bodyweight_plus',
		[],
		75,
		'Coudes à 45 degrés, poitrine au sol, corps gainé.'
	),
	e(
		'feet-elevated-push-up',
		'Pompes pieds surélevés',
		['chest', 'shoulders'],
		['triceps', 'core'],
		'push_horizontal',
		'bodyweight_plus',
		[],
		90,
		'Pieds sur une chaise, ne creuse pas le bas du dos.'
	),
	e(
		'decline-push-up',
		'Pompes déclinées',
		['chest', 'shoulders'],
		['triceps', 'core'],
		'push_horizontal',
		'bodyweight_plus',
		[BENCH],
		90,
		'Pieds sur le banc, descends en contrôlant.'
	),
	e(
		'archer-push-up',
		'Pompes archer',
		['chest'],
		['triceps', 'shoulders', 'core'],
		'push_horizontal',
		'bodyweight_plus',
		[],
		90,
		'Descends d’un côté, l’autre bras reste tendu.'
	),
	e(
		'assisted-one-arm-push-up',
		'Pompes une main assistées',
		['chest'],
		['triceps', 'shoulders', 'core'],
		'push_horizontal',
		'bodyweight',
		[],
		120,
		'Une main portante, l’autre sur un appui léger.',
		UNI
	),
	e(
		'close-grip-push-up',
		'Pompes mains rapprochées',
		['triceps'],
		['chest', 'shoulders'],
		'push_horizontal',
		'bodyweight_plus',
		[],
		75,
		'Mains sous la poitrine, coudes le long du corps.'
	),
	e(
		'dumbbell-bench-press',
		'Développé couché haltères',
		['chest'],
		['triceps', 'shoulders'],
		'push_horizontal',
		'dumbbell_pair',
		[DB, BENCH],
		120,
		'Omoplates serrées, descends jusqu’à la poitrine.'
	),
	e(
		'incline-dumbbell-press',
		'Développé incliné haltères',
		['chest', 'shoulders'],
		['triceps'],
		'push_horizontal',
		'dumbbell_pair',
		[DB, BENCH],
		120,
		'Banc à 30 degrés, pousse vers le haut de la poitrine.'
	),
	e(
		'dumbbell-floor-press',
		'Développé au sol haltères',
		['chest'],
		['triceps', 'shoulders'],
		'push_horizontal',
		'dumbbell_pair',
		[DB],
		105,
		'Les coudes touchent le sol, pause, puis pousse.'
	),
	e(
		'dumbbell-fly',
		'Écartés couchés haltères',
		['chest'],
		['shoulders'],
		'isolation',
		'dumbbell_pair',
		[DB, BENCH],
		75,
		'Coudes légèrement fléchis, ouvre comme une étreinte.'
	),
	e(
		'incline-dumbbell-fly',
		'Écartés inclinés haltères',
		['chest'],
		['shoulders'],
		'isolation',
		'dumbbell_pair',
		[DB, BENCH],
		75,
		'Banc incliné, étire la poitrine sans descendre trop bas.'
	),
	e(
		'band-chest-press',
		'Développé pectoraux élastique',
		['chest'],
		['triceps', 'shoulders'],
		'push_horizontal',
		'band',
		[BANDS],
		75,
		'Élastique dans le dos, pousse droit devant toi.'
	),
	e(
		'band-fly',
		'Écartés élastique',
		['chest'],
		['shoulders'],
		'isolation',
		'band',
		[BANDS],
		60,
		'Bras presque tendus, rapproche les mains devant toi.'
	),
	e(
		'barbell-bench-press',
		'Développé couché barre',
		['chest'],
		['triceps', 'shoulders'],
		'push_horizontal',
		'barbell',
		[BB, BENCH],
		150,
		'Pieds ancrés, barre sur le bas de la poitrine.'
	),
	// Triceps
	e(
		'bench-dip-bent',
		'Dips sur banc jambes pliées',
		['triceps'],
		['chest', 'shoulders'],
		'push_vertical',
		'bodyweight_plus',
		[BENCH],
		75,
		'Mains sur le banc, dos près du banc, coudes vers l’arrière.'
	),
	e(
		'bench-dip',
		'Dips sur banc jambes tendues',
		['triceps'],
		['chest', 'shoulders'],
		'push_vertical',
		'bodyweight_plus',
		[BENCH],
		75,
		'Jambes tendues, descends à 90 degrés au coude.'
	),
	e(
		'weighted-bench-dip',
		'Dips sur banc lestés',
		['triceps'],
		['chest', 'shoulders'],
		'push_vertical',
		'bodyweight_plus',
		[BENCH, VEST],
		90,
		'Même geste, gilet lesté.'
	),
	e(
		'overhead-dumbbell-extension',
		'Extension triceps haltère derrière la tête',
		['triceps'],
		[],
		'isolation',
		'dumbbell_single',
		[DB],
		75,
		'Coudes serrés, descends l’haltère derrière la nuque.'
	),
	e(
		'dumbbell-kickback',
		'Kickback triceps',
		['triceps'],
		[],
		'isolation',
		'dumbbell_single',
		[DB],
		60,
		'Coude fixe contre le corps, tends le bras vers l’arrière.',
		UNI
	),
	e(
		'lying-triceps-extension',
		'Extension triceps couché haltères',
		['triceps'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB, BENCH],
		75,
		'Coudes pointés au plafond, descends vers le front.'
	),
	e(
		'band-triceps-pushdown',
		'Extension triceps élastique',
		['triceps'],
		[],
		'isolation',
		'band',
		[BANDS],
		60,
		'Élastique fixé en haut, coudes collés, pousse vers le bas.'
	),
	// Shoulders
	e(
		'pike-push-up',
		'Pompes en pic',
		['shoulders'],
		['triceps', 'chest'],
		'push_vertical',
		'bodyweight_plus',
		[],
		90,
		'Hanches hautes, la tête descend entre les mains.'
	),
	e(
		'elevated-pike-push-up',
		'Pompes en pic pieds surélevés',
		['shoulders'],
		['triceps', 'chest'],
		'push_vertical',
		'bodyweight_plus',
		[],
		105,
		'Pieds sur une chaise, tête vers le sol devant les mains.'
	),
	e(
		'dumbbell-shoulder-press',
		'Développé militaire haltères',
		['shoulders'],
		['triceps', 'core'],
		'push_vertical',
		'dumbbell_pair',
		[DB],
		120,
		'Debout, gainé, pousse au-dessus de la tête sans cambrer.'
	),
	e(
		'seated-dumbbell-press',
		'Développé épaules assis',
		['shoulders'],
		['triceps'],
		'push_vertical',
		'dumbbell_pair',
		[DB, BENCH],
		105,
		'Dos calé contre le dossier, bassin collé au banc.'
	),
	e(
		'arnold-press',
		'Développé Arnold',
		['shoulders'],
		['triceps'],
		'push_vertical',
		'dumbbell_pair',
		[DB],
		105,
		'Rotation des paumes pendant la poussée.'
	),
	e(
		'single-arm-dumbbell-press',
		'Développé militaire un bras',
		['shoulders'],
		['triceps', 'core'],
		'push_vertical',
		'dumbbell_single',
		[DB],
		90,
		'Gaine le tronc, ne penche pas de côté.',
		UNI
	),
	e(
		'band-overhead-press',
		'Développé épaules élastique',
		['shoulders'],
		['triceps'],
		'push_vertical',
		'band',
		[BANDS],
		75,
		'Pieds sur l’élastique, pousse au-dessus de la tête.'
	),
	e(
		'barbell-overhead-press',
		'Développé militaire barre',
		['shoulders'],
		['triceps', 'core'],
		'push_vertical',
		'barbell',
		[BB],
		150,
		'Fessiers serrés, la barre passe près du visage.'
	),
	e(
		'kettlebell-press',
		'Développé kettlebell',
		['shoulders'],
		['triceps', 'core'],
		'push_vertical',
		'kettlebell',
		[KB],
		90,
		'Poignet droit, pousse la cloche au-dessus de l’épaule.',
		UNI
	),
	e(
		'lateral-raise',
		'Élévations latérales',
		['shoulders'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB],
		60,
		'Monte les coudes jusqu’à l’épaule, sans élan.'
	),
	e(
		'front-raise',
		'Élévations frontales',
		['shoulders'],
		['chest'],
		'isolation',
		'dumbbell_pair',
		[DB],
		60,
		'Monte à hauteur d’épaule, contrôle la descente.'
	),
	e(
		'rear-delt-fly',
		'Oiseau haltères buste penché',
		['shoulders'],
		['back'],
		'isolation',
		'dumbbell_pair',
		[DB],
		60,
		'Buste penché, écarte les bras en serrant les omoplates.'
	),
	e(
		'band-lateral-raise',
		'Élévations latérales élastique',
		['shoulders'],
		[],
		'isolation',
		'band',
		[BANDS],
		60,
		'Pieds sur l’élastique, monte les bras sur les côtés.'
	),
	e(
		'band-face-pull',
		'Face pull élastique',
		['shoulders'],
		['back'],
		'pull_horizontal',
		'band',
		[BANDS],
		60,
		'Tire vers le visage, coudes hauts, écarte les mains.'
	),
	// Back
	e(
		'scapular-pull-up',
		'Tractions scapulaires',
		['back'],
		['biceps'],
		'pull_vertical',
		'bodyweight',
		[BAR],
		75,
		'Bras tendus, monte uniquement en abaissant les omoplates.'
	),
	e(
		'negative-pull-up',
		'Tractions négatives',
		['back'],
		['biceps'],
		'pull_vertical',
		'bodyweight',
		[BAR],
		90,
		'Monte avec un appui, redescends en 4 secondes.'
	),
	e(
		'band-assisted-pull-up',
		'Tractions assistées élastique',
		['back'],
		['biceps'],
		'pull_vertical',
		'bodyweight',
		[BAR, BANDS],
		105,
		'Élastique sous le genou, menton au-dessus de la barre.'
	),
	e(
		'pull-up',
		'Tractions',
		['back'],
		['biceps', 'core'],
		'pull_vertical',
		'bodyweight_plus',
		[BAR],
		120,
		'Épaules basses, menton au-dessus de la barre, descente contrôlée.'
	),
	e(
		'weighted-pull-up',
		'Tractions lestées',
		['back'],
		['biceps', 'core'],
		'pull_vertical',
		'bodyweight_plus',
		[BAR, VEST],
		150,
		'Même geste avec le gilet, aucun balancement.'
	),
	e(
		'chin-up',
		'Tractions supination',
		['back', 'biceps'],
		['core'],
		'pull_vertical',
		'bodyweight_plus',
		[BAR],
		120,
		'Paumes vers toi, tire les coudes vers les hanches.'
	),
	e(
		'dead-hang',
		'Suspension à la barre',
		['back'],
		['biceps', 'core'],
		'pull_vertical',
		'bodyweight',
		[BAR],
		60,
		'Épaules actives, bras tendus, respire calmement.',
		ISO
	),
	e(
		'band-lat-pulldown',
		'Tirage vertical élastique',
		['back'],
		['biceps'],
		'pull_vertical',
		'band',
		[BANDS, BAR],
		75,
		'Élastique fixé à la barre, tire les coudes vers les côtes.'
	),
	e(
		'dumbbell-pullover',
		'Pull-over haltère',
		['back'],
		['chest', 'triceps'],
		'pull_vertical',
		'dumbbell_single',
		[DB, BENCH],
		75,
		'Bras presque tendus, amène l’haltère derrière la tête.'
	),
	e(
		'table-row-bent',
		'Rowing sous table genoux fléchis',
		['back'],
		['biceps'],
		'pull_horizontal',
		'bodyweight',
		[],
		75,
		'Allongé sous une table solide, tire la poitrine vers le bord.'
	),
	e(
		'table-row',
		'Rowing australien',
		['back'],
		['biceps', 'core'],
		'pull_horizontal',
		'bodyweight_plus',
		[],
		90,
		'Corps gainé, jambes tendues, poitrine au bord de la table.'
	),
	e(
		'feet-elevated-table-row',
		'Rowing australien pieds surélevés',
		['back'],
		['biceps', 'core'],
		'pull_horizontal',
		'bodyweight_plus',
		[],
		105,
		'Pieds sur une chaise, tire en gardant le corps droit.'
	),
	e(
		'one-arm-dumbbell-row',
		'Rowing un bras haltère',
		['back'],
		['biceps'],
		'pull_horizontal',
		'dumbbell_single',
		[DB],
		90,
		'Dos plat, tire le coude vers la hanche.',
		UNI
	),
	e(
		'bent-over-dumbbell-row',
		'Rowing penché haltères',
		['back'],
		['biceps', 'glutes_hams'],
		'pull_horizontal',
		'dumbbell_pair',
		[DB],
		105,
		'Buste à 45 degrés, tire les coudes vers l’arrière.'
	),
	e(
		'chest-supported-row',
		'Rowing buste sur banc incliné',
		['back'],
		['biceps', 'shoulders'],
		'pull_horizontal',
		'dumbbell_pair',
		[DB, BENCH],
		90,
		'Poitrine appuyée sur le dossier, serre les omoplates.'
	),
	e(
		'band-row',
		'Rowing élastique assis',
		['back'],
		['biceps'],
		'pull_horizontal',
		'band',
		[BANDS],
		60,
		'Jambes tendues, tire vers le ventre, dos droit.'
	),
	e(
		'one-arm-band-row',
		'Rowing un bras élastique',
		['back'],
		['biceps'],
		'pull_horizontal',
		'band',
		[BANDS],
		60,
		'Élastique fixé devant, tire le coude vers l’arrière.',
		UNI
	),
	e(
		'barbell-row',
		'Rowing barre',
		['back'],
		['biceps', 'glutes_hams'],
		'pull_horizontal',
		'barbell',
		[BB],
		150,
		'Dos plat, tire la barre vers le nombril.'
	),
	e(
		'kettlebell-row',
		'Rowing kettlebell',
		['back'],
		['biceps'],
		'pull_horizontal',
		'kettlebell',
		[KB],
		90,
		'Appuie une main, tire la cloche vers la hanche.',
		UNI
	),
	e(
		'dumbbell-shrug',
		'Haussements d’épaules haltères',
		['back'],
		['shoulders'],
		'isolation',
		'dumbbell_pair',
		[DB],
		60,
		'Monte les épaules vers les oreilles, sans rouler.'
	),
	e(
		'superman',
		'Superman',
		['back'],
		['glutes_hams'],
		'isolation',
		'bodyweight',
		[],
		60,
		'Sur le ventre, lève bras et jambes en regardant le sol.'
	),
	// Biceps
	e(
		'dumbbell-curl',
		'Curl haltères',
		['biceps'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB],
		60,
		'Coudes fixes le long du corps, ne balance pas le buste.'
	),
	e(
		'hammer-curl',
		'Curl marteau',
		['biceps'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB],
		60,
		'Paumes face à face, coudes collés.'
	),
	e(
		'alternating-curl',
		'Curl alterné',
		['biceps'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB],
		60,
		'Un bras puis l’autre. Compte les reps d’un seul bras.'
	),
	e(
		'incline-dumbbell-curl',
		'Curl incliné haltères',
		['biceps'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB, BENCH],
		60,
		'Bras pendants derrière le buste, étire bien en bas.'
	),
	e(
		'concentration-curl',
		'Curl concentré',
		['biceps'],
		[],
		'isolation',
		'dumbbell_single',
		[DB],
		60,
		'Coude appuyé contre la cuisse, monte sans élan.',
		UNI
	),
	e(
		'band-curl',
		'Curl élastique',
		['biceps'],
		[],
		'isolation',
		'band',
		[BANDS],
		60,
		'Pieds sur l’élastique, coudes fixes.'
	),
	e(
		'barbell-curl',
		'Curl barre',
		['biceps'],
		[],
		'isolation',
		'barbell',
		[BB],
		75,
		'Dos droit, monte la barre sans cambrer.'
	),
	// Quads / squat / lunge
	e(
		'chair-squat',
		'Squat sur chaise',
		['quads', 'glutes_hams'],
		[],
		'squat',
		'bodyweight',
		[],
		60,
		'Assieds-toi sur la chaise puis relève-toi sans élan.'
	),
	e(
		'air-squat',
		'Squat au poids du corps',
		['quads', 'glutes_hams'],
		['core'],
		'squat',
		'bodyweight_plus',
		[],
		60,
		'Pieds largeur d’épaules, genoux dans l’axe des pieds.'
	),
	e(
		'goblet-squat',
		'Squat gobelet',
		['quads', 'glutes_hams'],
		['core'],
		'squat',
		'dumbbell_single',
		[DB],
		90,
		'Haltère contre la poitrine, descends en gardant le buste droit.'
	),
	e(
		'bulgarian-split-squat',
		'Squat bulgare',
		['quads', 'glutes_hams'],
		['core'],
		'lunge',
		'dumbbell_pair',
		[DB, BENCH],
		105,
		'Pied arrière sur le banc, descends droit vers le bas.',
		UNI
	),
	e(
		'assisted-pistol-squat',
		'Pistol squat assisté',
		['quads', 'glutes_hams'],
		['core'],
		'squat',
		'bodyweight',
		[],
		105,
		'Tiens-toi à un appui, descends sur une jambe.',
		UNI
	),
	e(
		'pistol-squat',
		'Pistol squat',
		['quads', 'glutes_hams'],
		['core'],
		'squat',
		'bodyweight_plus',
		[],
		120,
		'Jambe libre tendue devant, talon au sol.',
		UNI
	),
	e(
		'dumbbell-front-squat',
		'Squat avant haltères',
		['quads'],
		['glutes_hams', 'core'],
		'squat',
		'dumbbell_pair',
		[DB],
		105,
		'Haltères sur les épaules, coudes hauts.'
	),
	e(
		'band-squat',
		'Squat élastique',
		['quads', 'glutes_hams'],
		[],
		'squat',
		'band',
		[BANDS],
		75,
		'Élastique sous les pieds et sur les épaules.'
	),
	e(
		'kettlebell-goblet-squat',
		'Squat gobelet kettlebell',
		['quads', 'glutes_hams'],
		['core'],
		'squat',
		'kettlebell',
		[KB],
		90,
		'Cloche contre la poitrine, coudes entre les genoux.'
	),
	e(
		'barbell-back-squat',
		'Squat barre',
		['quads', 'glutes_hams'],
		['core', 'back'],
		'squat',
		'barbell',
		[BB],
		150,
		'Barre sur les trapèzes, descends sous la parallèle.'
	),
	e(
		'jump-squat',
		'Squats sautés',
		['quads'],
		['glutes_hams'],
		'squat',
		'bodyweight',
		[],
		75,
		'Saute avec explosivité, réceptionne en douceur.'
	),
	e(
		'wall-sit',
		'Chaise murale',
		['quads'],
		['glutes_hams'],
		'squat',
		'bodyweight',
		[],
		60,
		'Dos au mur, cuisses à l’horizontale.',
		ISO
	),
	e(
		'reverse-lunge',
		'Fentes arrière',
		['quads', 'glutes_hams'],
		['core'],
		'lunge',
		'bodyweight_plus',
		[],
		75,
		'Grand pas en arrière, genou avant au-dessus de la cheville.',
		UNI
	),
	e(
		'dumbbell-reverse-lunge',
		'Fentes arrière haltères',
		['quads', 'glutes_hams'],
		['core'],
		'lunge',
		'dumbbell_pair',
		[DB],
		90,
		'Haltères le long du corps, buste droit.',
		UNI
	),
	e(
		'walking-lunge',
		'Fentes marchées haltères',
		['quads', 'glutes_hams'],
		['core'],
		'lunge',
		'dumbbell_pair',
		[DB],
		90,
		'Pas longs et réguliers, genou arrière près du sol.',
		UNI
	),
	e(
		'lateral-lunge',
		'Fentes latérales',
		['quads', 'glutes_hams'],
		[],
		'lunge',
		'bodyweight_plus',
		[],
		75,
		'Pas sur le côté, fesses en arrière, jambe tendue.',
		UNI
	),
	e(
		'step-up',
		'Montées sur banc haltères',
		['quads', 'glutes_hams'],
		[],
		'lunge',
		'dumbbell_pair',
		[DB, BENCH],
		90,
		'Pousse avec la jambe sur le banc, sans élan de l’autre.',
		UNI
	),
	// Glutes / hamstrings
	e(
		'glute-bridge',
		'Pont fessier',
		['glutes_hams'],
		['core'],
		'hinge',
		'bodyweight_plus',
		[],
		60,
		'Talons près des fesses, monte le bassin et serre.'
	),
	e(
		'single-leg-glute-bridge',
		'Pont fessier unijambiste',
		['glutes_hams'],
		['core'],
		'hinge',
		'bodyweight',
		[],
		75,
		'Une jambe tendue, bassin à plat en montant.',
		UNI
	),
	e(
		'hip-thrust',
		'Hip thrust haltère',
		['glutes_hams'],
		['quads'],
		'hinge',
		'dumbbell_single',
		[DB, BENCH],
		90,
		'Haut du dos sur le banc, menton rentré, serre en haut.'
	),
	e(
		'single-leg-hip-thrust',
		'Hip thrust unijambiste',
		['glutes_hams'],
		['core'],
		'hinge',
		'bodyweight_plus',
		[BENCH],
		105,
		'Une jambe, bassin à l’horizontale en haut.',
		UNI
	),
	e(
		'barbell-hip-thrust',
		'Hip thrust barre',
		['glutes_hams'],
		['quads'],
		'hinge',
		'barbell',
		[BB, BENCH],
		120,
		'Barre sur le bassin, menton rentré, pause en haut.'
	),
	e(
		'good-morning',
		'Good morning',
		['glutes_hams'],
		['back'],
		'hinge',
		'bodyweight',
		[],
		60,
		'Mains derrière la tête, bascule le bassin en arrière.'
	),
	e(
		'romanian-deadlift',
		'Soulevé de terre roumain haltères',
		['glutes_hams'],
		['back', 'core'],
		'hinge',
		'dumbbell_pair',
		[DB],
		105,
		'Dos plat, haltères glissent le long des cuisses.'
	),
	e(
		'single-leg-rdl',
		'Soulevé de terre roumain unijambiste',
		['glutes_hams'],
		['core', 'back'],
		'hinge',
		'dumbbell_single',
		[DB],
		90,
		'Bascule le buste, jambe arrière dans le prolongement.',
		UNI
	),
	e(
		'barbell-deadlift',
		'Soulevé de terre barre',
		['glutes_hams', 'back'],
		['quads', 'core'],
		'hinge',
		'barbell',
		[BB],
		180,
		'Dos plat, pousse le sol, barre près des jambes.'
	),
	e(
		'kettlebell-swing',
		'Swing kettlebell',
		['glutes_hams'],
		['back', 'core'],
		'hinge',
		'kettlebell',
		[KB],
		90,
		'Charnière de hanche, la cloche monte grâce à l’élan des hanches.'
	),
	e(
		'band-pull-through',
		'Pull-through élastique',
		['glutes_hams'],
		['back'],
		'hinge',
		'band',
		[BANDS],
		60,
		'Élastique entre les jambes, projette les hanches vers l’avant.'
	),
	e(
		'donkey-kick',
		'Donkey kick',
		['glutes_hams'],
		[],
		'isolation',
		'bodyweight',
		[],
		45,
		'À quatre pattes, pousse le talon vers le plafond.',
		UNI
	),
	e(
		'hamstring-slide-curl',
		'Curl ischio-jambiers glissé',
		['glutes_hams'],
		['core'],
		'hinge',
		'bodyweight',
		[],
		75,
		'Sur le dos, pieds sur une serviette, glisse et ramène.'
	),
	// Core
	e(
		'knee-plank',
		'Planche sur les genoux',
		['core'],
		[],
		'core_anti_extension',
		'bodyweight',
		[],
		45,
		'Avant-bras au sol, bassin aligné avec les épaules.',
		ISO
	),
	e(
		'plank',
		'Planche',
		['core'],
		['shoulders'],
		'core_anti_extension',
		'bodyweight_plus',
		[],
		60,
		'Corps aligné, fessiers et ventre serrés.',
		ISO
	),
	e(
		'long-lever-plank',
		'Planche bras allongés',
		['core'],
		['shoulders'],
		'core_anti_extension',
		'bodyweight',
		[],
		60,
		'Coudes avancés devant les épaules, ne cambre pas.',
		ISO
	),
	e(
		'side-plank',
		'Planche latérale',
		['core'],
		['shoulders'],
		'core_rotation',
		'bodyweight',
		[],
		45,
		'Coude sous l’épaule, hanche haute.',
		{ mode: 'isometric', uni: true }
	),
	e(
		'side-plank-leg-lift',
		'Planche latérale jambe levée',
		['core'],
		['glutes_hams'],
		'core_rotation',
		'bodyweight',
		[],
		60,
		'Lève la jambe du dessus en gardant la hanche haute.',
		{ mode: 'isometric', uni: true }
	),
	e(
		'tucked-hollow-hold',
		'Hollow hold genoux groupés',
		['core'],
		[],
		'core_flexion',
		'bodyweight',
		[],
		45,
		'Bas du dos plaqué au sol, genoux vers la poitrine.',
		ISO
	),
	e(
		'hollow-hold',
		'Hollow hold',
		['core'],
		[],
		'core_flexion',
		'bodyweight',
		[],
		60,
		'Bras et jambes tendus, bas du dos plaqué au sol.',
		ISO
	),
	e(
		'dead-bug',
		'Dead bug',
		['core'],
		[],
		'core_anti_extension',
		'bodyweight',
		[],
		45,
		'Bas du dos au sol, bouge bras et jambe opposés.'
	),
	e(
		'bird-dog',
		'Bird dog',
		['core'],
		['back', 'glutes_hams'],
		'core_anti_extension',
		'bodyweight',
		[],
		45,
		'Étends bras et jambe opposés, bassin stable.',
		UNI
	),
	e(
		'mountain-climber',
		'Mountain climbers',
		['core'],
		['shoulders', 'quads'],
		'core_anti_extension',
		'bodyweight',
		[],
		60,
		'Position de pompe, ramène les genoux vers la poitrine.'
	),
	e(
		'crunch',
		'Crunch',
		['core'],
		[],
		'core_flexion',
		'bodyweight',
		[],
		45,
		'Enroule le haut du dos, lombaires au sol.'
	),
	e(
		'bicycle-crunch',
		'Crunch vélo',
		['core'],
		[],
		'core_rotation',
		'bodyweight',
		[],
		45,
		'Coude vers le genou opposé, rotation du buste.'
	),
	e(
		'russian-twist',
		'Rotations russes',
		['core'],
		[],
		'core_rotation',
		'dumbbell_single',
		[DB],
		60,
		'Buste incliné, tourne les épaules, pas seulement les bras.'
	),
	e(
		'reverse-crunch',
		'Crunch inversé',
		['core'],
		[],
		'core_flexion',
		'bodyweight',
		[],
		45,
		'Enroule le bassin vers la poitrine, sans élan.'
	),
	e(
		'lying-leg-raise',
		'Relevés de jambes allongé',
		['core'],
		['quads'],
		'core_flexion',
		'bodyweight',
		[],
		60,
		'Bas du dos plaqué, descends les jambes lentement.'
	),
	e(
		'hanging-knee-raise',
		'Relevés de genoux suspendu',
		['core'],
		['back'],
		'core_flexion',
		'bodyweight',
		[BAR],
		75,
		'Suspendu, enroule le bassin, genoux vers la poitrine.'
	),
	e(
		'hanging-leg-raise',
		'Relevés de jambes suspendu',
		['core'],
		['back'],
		'core_flexion',
		'bodyweight',
		[BAR],
		90,
		'Jambes tendues, monte sans balancer.'
	),
	e(
		'band-pallof-press',
		'Pallof press élastique',
		['core'],
		['shoulders'],
		'core_rotation',
		'band',
		[BANDS],
		45,
		'De profil à l’élastique, tends les bras sans pivoter.',
		UNI
	),
	e(
		'band-woodchop',
		'Bûcheron élastique',
		['core'],
		['shoulders'],
		'core_rotation',
		'band',
		[BANDS],
		45,
		'Diagonale du haut vers le bas, pivote avec les hanches.',
		UNI
	),
	e(
		'farmer-carry',
		'Marche du fermier',
		['core'],
		['back', 'shoulders'],
		'carry',
		'dumbbell_pair',
		[DB],
		90,
		'Épaules basses, buste droit, marche avec contrôle.',
		ISO
	),
	// Expansion: chest / push horizontal
	e(
		'incline-barbell-press',
		'Développé incliné barre',
		['chest', 'shoulders'],
		['triceps'],
		'push_horizontal',
		'barbell',
		[BB, BENCH],
		150,
		'Barre vers le haut de la poitrine, coudes sous les poignets.'
	),
	e(
		'dumbbell-squeeze-press',
		'Développé haltères serrés',
		['chest'],
		['triceps', 'shoulders'],
		'push_horizontal',
		'dumbbell_pair',
		[DB, BENCH],
		105,
		'Plaque les haltères l’un contre l’autre et garde la pression.'
	),
	e(
		'close-grip-bench-press',
		'Développé couché prise serrée',
		['triceps', 'chest'],
		['shoulders'],
		'push_horizontal',
		'barbell',
		[BB, BENCH],
		150,
		'Mains à largeur d’épaules, coudes près du corps.'
	),
	e(
		'barbell-floor-press',
		'Développé au sol barre',
		['chest', 'triceps'],
		['shoulders'],
		'push_horizontal',
		'barbell',
		[BB],
		150,
		'Allongé au sol, pose les triceps avant de repousser.'
	),
	e(
		'spiderman-push-up',
		'Pompes Spiderman',
		['chest'],
		['core', 'triceps', 'shoulders'],
		'push_horizontal',
		'bodyweight_plus',
		[],
		90,
		'À la descente, amène un genou vers le coude, en alternant.'
	),
	// Expansion: shoulders / push vertical
	e(
		'dumbbell-push-press',
		'Push press haltères',
		['shoulders'],
		['triceps', 'quads'],
		'push_vertical',
		'dumbbell_pair',
		[DB],
		120,
		'Fléchis légèrement les jambes, puis pousse en t’aidant de l’impulsion.'
	),
	e(
		'kettlebell-bottom-up-press',
		'Développé kettlebell renversé',
		['shoulders'],
		['core', 'triceps'],
		'push_vertical',
		'kettlebell',
		[KB],
		90,
		'Cloche vers le haut, poignet droit, pousse en restant stable.',
		UNI
	),
	// Expansion: rows
	e(
		'pendlay-row',
		'Rowing Pendlay',
		['back'],
		['biceps', 'glutes_hams'],
		'pull_horizontal',
		'barbell',
		[BB],
		150,
		'Dos à plat, tire la barre du sol vers le bas de la poitrine, repose à chaque rep.'
	),
	e(
		'renegade-row',
		'Rowing renégat',
		['back'],
		['core', 'biceps', 'chest'],
		'pull_horizontal',
		'dumbbell_pair',
		[DB],
		105,
		'En appui sur les haltères, tire un coude sans pivoter le bassin.',
		UNI
	),
	e(
		'band-pull-apart',
		'Écartement élastique',
		['back', 'shoulders'],
		[],
		'pull_horizontal',
		'band',
		[BANDS],
		45,
		'Bras tendus devant toi, écarte l’élastique en serrant les omoplates.'
	),
	e(
		'upright-row',
		'Rowing menton barre',
		['shoulders'],
		['back', 'biceps'],
		'isolation',
		'barbell',
		[BB],
		90,
		'Monte la barre le long du corps, coudes plus hauts que les mains, sans dépasser le sternum.'
	),
	e(
		'incline-y-raise',
		'Élévations en Y banc incliné',
		['shoulders', 'back'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB, BENCH],
		60,
		'Allongé sur le ventre, monte les bras en Y, pouces vers le haut.'
	),
	// Expansion: pull-up
	e(
		'neutral-grip-pull-up',
		'Tractions prise neutre',
		['back', 'biceps'],
		['core'],
		'pull_vertical',
		'bodyweight_plus',
		[BAR],
		120,
		'Paumes face à face, tire les coudes vers les hanches.'
	),
	// Expansion: squat
	e(
		'barbell-front-squat',
		'Squat avant barre',
		['quads'],
		['glutes_hams', 'core'],
		'squat',
		'barbell',
		[BB],
		150,
		'Barre sur l’avant des épaules, coudes hauts, buste vertical.'
	),
	e(
		'sumo-goblet-squat',
		'Squat sumo haltère',
		['quads', 'glutes_hams'],
		['core'],
		'squat',
		'dumbbell_single',
		[DB],
		90,
		'Pieds larges, pointes ouvertes, haltère entre les jambes, genoux dans l’axe.'
	),
	// Expansion: hinge
	e(
		'sumo-deadlift',
		'Soulevé de terre sumo',
		['glutes_hams', 'quads'],
		['back', 'core'],
		'hinge',
		'barbell',
		[BB],
		180,
		'Pieds larges, dos neutre, pousse le sol en écartant les genoux.'
	),
	e(
		'barbell-romanian-deadlift',
		'Soulevé de terre roumain barre',
		['glutes_hams'],
		['back', 'core'],
		'hinge',
		'barbell',
		[BB],
		150,
		'Recule les hanches, barre collée aux jambes, dos plat.'
	),
	e(
		'kettlebell-deadlift',
		'Soulevé de terre kettlebell',
		['glutes_hams'],
		['back', 'quads', 'core'],
		'hinge',
		'kettlebell',
		[KB],
		90,
		'Kettlebell entre les pieds, pousse les hanches vers l’avant en te redressant.'
	),
	e(
		'one-arm-kettlebell-swing',
		'Swing kettlebell une main',
		['glutes_hams'],
		['core', 'shoulders', 'back'],
		'hinge',
		'kettlebell',
		[KB],
		75,
		'Propulse avec les hanches, bras relâché, bassin stable.',
		UNI
	),
	e(
		'barbell-good-morning',
		'Good morning barre',
		['glutes_hams'],
		['back', 'core'],
		'hinge',
		'barbell',
		[BB],
		120,
		'Barre sur les trapèzes, bascule le buste en reculant les hanches, dos plat.'
	),
	// Expansion: lunge
	e(
		'cossack-squat',
		'Squat cosaque',
		['quads', 'glutes_hams'],
		['core'],
		'lunge',
		'bodyweight_plus',
		[],
		75,
		'Descends sur une jambe, l’autre tendue, talon au sol.',
		UNI
	),
	e(
		'dumbbell-forward-lunge',
		'Fentes avant haltères',
		['quads', 'glutes_hams'],
		['core'],
		'lunge',
		'dumbbell_pair',
		[DB],
		90,
		'Grand pas en avant, genou avant au-dessus du pied, pousse pour revenir.',
		UNI
	),
	// Expansion: core
	e(
		'v-up',
		'V-ups',
		['core'],
		['quads'],
		'core_flexion',
		'bodyweight',
		[],
		60,
		'Monte buste et jambes en même temps pour toucher les pieds.'
	),
	e(
		'weighted-crunch',
		'Crunch lesté',
		['core'],
		[],
		'core_flexion',
		'dumbbell_single',
		[DB],
		60,
		'Haltère contre la poitrine, enroule les côtes vers le bassin.'
	),
	e(
		'kettlebell-halo',
		'Halo kettlebell',
		['core', 'shoulders'],
		['back'],
		'core_rotation',
		'kettlebell',
		[KB],
		60,
		'Fais passer la cloche autour de la tête, côtes basses, sans cambrer.'
	),
	e(
		'plank-shoulder-tap',
		'Planche avec tape-épaule',
		['core'],
		['shoulders', 'chest'],
		'core_anti_extension',
		'bodyweight',
		[],
		60,
		'Pieds écartés, touche l’épaule opposée sans balancer le bassin.'
	),
	// Expansion: arms, shoulders, glutes isolation
	e(
		'barbell-skull-crusher',
		'Barre au front',
		['triceps'],
		['shoulders'],
		'isolation',
		'barbell',
		[BB, BENCH],
		90,
		'Coudes fixes, fléchis les avant-bras jusqu’au front.'
	),
	e(
		'zottman-curl',
		'Curl Zottman',
		['biceps'],
		['shoulders'],
		'isolation',
		'dumbbell_pair',
		[DB],
		75,
		'Monte en supination, tourne les poignets en haut, redescends en pronation.'
	),
	e(
		'spider-curl',
		'Curl araignée',
		['biceps'],
		[],
		'isolation',
		'dumbbell_pair',
		[DB, BENCH],
		75,
		'Poitrine sur le banc incliné, bras pendants, curl sans balancer.'
	),
	e(
		'band-external-rotation',
		'Rotation externe élastique',
		['shoulders'],
		['back'],
		'isolation',
		'band',
		[BANDS],
		45,
		'Coude collé au flanc à 90 degrés, ouvre l’avant-bras vers l’extérieur.',
		UNI
	),
	e(
		'band-hip-abduction',
		'Abduction de hanche élastique',
		['glutes_hams'],
		['core'],
		'isolation',
		'band',
		[BANDS],
		45,
		'Élastique au-dessus des genoux, écarte la jambe sans pencher le buste.',
		UNI
	),
	e(
		'band-leg-curl',
		'Curl ischio-jambiers élastique',
		['glutes_hams'],
		[],
		'isolation',
		'band',
		[BANDS],
		60,
		'Allongé sur le ventre, ramène le talon vers les fessiers contre l’élastique.',
		UNI
	),
	// Expansion: carries
	e(
		'suitcase-carry',
		'Marche de la valise',
		['core'],
		['back', 'shoulders'],
		'carry',
		'dumbbell_single',
		[DB],
		75,
		'Un haltère d’un seul côté, reste droit sans t’incliner.',
		{ mode: 'isometric', uni: true }
	),
	e(
		'kettlebell-rack-carry',
		'Marche kettlebell en rack',
		['core'],
		['shoulders', 'quads'],
		'carry',
		'kettlebell',
		[KB],
		75,
		'Cloche contre la poitrine, coude collé, marche gainé.',
		{ mode: 'isometric', uni: true }
	)
];

/** Variant chains, easiest first. Links are applied reciprocally. */
const CHAINS: string[][] = [
	[
		'knee-push-up',
		'incline-push-up',
		'push-up',
		'feet-elevated-push-up',
		'decline-push-up',
		'archer-push-up',
		'assisted-one-arm-push-up'
	],
	['bench-dip-bent', 'bench-dip', 'weighted-bench-dip'],
	['pike-push-up', 'elevated-pike-push-up'],
	['scapular-pull-up', 'negative-pull-up', 'band-assisted-pull-up', 'pull-up', 'weighted-pull-up'],
	['table-row-bent', 'table-row', 'feet-elevated-table-row'],
	[
		'chair-squat',
		'air-squat',
		'goblet-squat',
		'bulgarian-split-squat',
		'assisted-pistol-squat',
		'pistol-squat'
	],
	['reverse-lunge', 'dumbbell-reverse-lunge'],
	['glute-bridge', 'single-leg-glute-bridge'],
	['hip-thrust', 'single-leg-hip-thrust'],
	['good-morning', 'romanian-deadlift', 'single-leg-rdl'],
	['knee-plank', 'plank', 'long-lever-plank'],
	['side-plank', 'side-plank-leg-lift'],
	['tucked-hollow-hold', 'hollow-hold'],
	['reverse-crunch', 'lying-leg-raise', 'hanging-knee-raise', 'hanging-leg-raise'],
	['kettlebell-swing', 'one-arm-kettlebell-swing']
];

function link(list: Exercise[]): readonly Exercise[] {
	const byId = new Map(list.map((x) => [x.id, x]));
	for (const chain of CHAINS) {
		for (let i = 0; i < chain.length; i++) {
			const x = byId.get(chain[i]);
			if (!x) throw new Error(`Unknown exercise in chain: ${chain[i]}`);
			x.easier = i > 0 ? chain[i - 1] : null;
			x.harder = i < chain.length - 1 ? chain[i + 1] : null;
		}
	}
	return list;
}

export const EXERCISES: readonly Exercise[] = link(RAW);

const BY_ID: ReadonlyMap<string, Exercise> = new Map(EXERCISES.map((x) => [x.id, x]));

export function exerciseById(id: string): Exercise | undefined {
	return BY_ID.get(id);
}
