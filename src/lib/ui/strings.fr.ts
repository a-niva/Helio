/* Interface lexicon (AUDIT-UX.md 1.9), typed. Source of truth for UI copy: import, never retype.
   Non-breaking spaces (U+00A0) are written as escapes. {name} marks a variable, see fmt(). */

export const LEXICON_RULES = {
	maxWordsInSession: 8,
	maxWordsElsewhere: 20,
	forbidden: [
		'tu as manqué',
		"tu n'as pas",
		'dommage',
		'oups',
		'erreur',
		'raté',
		'échec',
		'PDC',
		'RIR',
		'!'
	]
} as const;

export const STR = {
	'L-01': 'Compte à voix haute\u00a0?',
	'L-02': 'Pose le téléphone, compte tes reps, dis «\u00a0stop\u00a0». Helio note tout seul.',
	'L-03': {
		accept: 'Activer le micro',
		later: 'Plus tard, au doigt'
	},
	'L-04': 'Micro refusé. Tout reste possible au doigt. Réactiver\u00a0: Réglages › Voix.',
	'L-05': 'Compte à voix haute, puis dis «\u00a0stop\u00a0».',
	'L-06': "Maintiens l'écran pour valider",
	'L-07': 'STOP · {reps}',
	'L-08': {
		text: 'Série {set} · {reps}\u00a0reps',
		action: 'Annuler'
	},
	'L-09': 'Pas {reps}\u00a0? Dis «\u00a0non\u00a0» et le bon nombre.',
	'L-10': 'Dis «\u00a0go\u00a0» ou maintiens pour enchaîner',
	'L-11': "Il t'en restait combien\u00a0?",
	'L-12': "Voix coupée\u00a0: pas de réseau. Maintiens l'écran pour valider.",
	'L-13': 'Voix revenue.',
	'L-14': {
		next: 'Ensuite\u00a0: {exercise}',
		take: 'Prends\u00a0: {equipment}'
	},
	'L-15': {
		change: '{from} → {to}\u00a0kg\u00a0: ajoute {delta}\u00a0kg de chaque côté',
		remove: '{from} → {to}\u00a0kg\u00a0: retire {delta}\u00a0kg de chaque côté',
		none: 'Rien à changer'
	},
	'L-16': {
		title: 'En pause',
		resume: 'Reprendre la séance',
		plan: 'Voir la séance',
		finish: 'Terminer la séance',
		abandon: 'Abandonner'
	},
	'L-17': {
		text: 'Séance abandonnée',
		action: 'Annuler'
	},
	'L-18': {
		text: 'Tu étais en pleine séance. On reprend\u00a0?',
		resume: 'Reprendre la séance',
		finish: 'Terminer la séance'
	},
	'L-19': {
		text: "{load}\u00a0kg, c'est ton max. Nouveau matériel\u00a0?",
		link: 'Mon matériel'
	},
	'L-20': {
		left: 'CÔTÉ GAUCHE',
		right: 'CÔTÉ DROIT',
		switch: 'Change de côté'
	},
	'L-21': {
		tempo: 'Descente en {s}\u00a0s',
		pause: 'Pause {s}\u00a0s en bas'
	},
	'L-22': {
		question: "Comment c'était\u00a0?",
		easy: 'Facile',
		ok: 'Correct',
		hard: 'Dur',
		skip: 'Terminer'
	},
	'L-23': '{muscle}\u00a0: encore en récupération, prêt {day}.',
	'L-24': {
		text: 'Jour de récupération. Prochaine séance {day}.',
		action: "M'entraîner quand même"
	},
	'L-25': '{exercise} · série {set}/{total}',
	'L-26': {
		title: 'Ton plan est prêt',
		body: '{n} séances par semaine, {min}\u00a0min, avec ton matériel.',
		action: 'Démarrer'
	},
	'L-27': {
		good: 'Fluide.',
		learned: 'Bien. 1 mot appris\u00a0: «\u00a0{word}\u00a0» = {n}.',
		hard: 'Difficile ici. Rapproche le téléphone ou baisse la musique.'
	},
	'L-28': {
		text: 'Retiré pour tenir en {min}\u00a0min',
		action: 'Remettre'
	},
	'L-29': {
		question: 'Où as-tu mal\u00a0?',
		effect: '{zone}\u00a0: exercices allégés pendant 2 semaines.'
	},
	'L-30': {
		text: 'Espace presque plein. Exporte tes données pour ne rien perdre.',
		action: 'Exporter'
	}
} as const;

export type StrId = keyof typeof STR;

type VarsOf<S extends string> = S extends `${string}{${infer V}}${infer R}` ? V | VarsOf<R> : never;

/** Replaces {name} placeholders. Missing variables are a type error for literal templates. */
export function fmt<S extends string>(
	template: S,
	vars: [VarsOf<S>] extends [never]
		? undefined | Record<string, never>
		: Record<VarsOf<S>, string | number>
): string {
	if (!vars) return template;
	return template.replace(/\{(\w+)\}/g, (m, k: string) => {
		const v = (vars as Record<string, string | number>)[k];
		return v === undefined ? m : String(v);
	});
}

/** Every leaf text of the lexicon, for tests (forbidden words, word counts, typography). */
export function allTexts(): { id: string; text: string }[] {
	const out: { id: string; text: string }[] = [];
	for (const [id, v] of Object.entries(STR)) {
		if (typeof v === 'string') out.push({ id, text: v });
		else for (const [k, t] of Object.entries(v)) out.push({ id: `${id}.${k}`, text: t as string });
	}
	return out;
}
