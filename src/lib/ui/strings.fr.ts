/* Interface lexicon (AUDIT-UX.md 1.9), typed. Source of truth for UI copy: import, never retype.
   Non-breaking spaces (U+00A0) are written as escapes. {name} marks a variable, see fmt(). */

export const LEXICON_RULES = {
	maxWordsInSession: 8,
	maxWordsElsewhere: 20,
	forbidden: [
		'tu as manqué',
		"tu n'as pas",
		'tu n’as pas',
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
	'L-02': 'Pose le téléphone, compte, dis «\u00a0stop\u00a0».',
	'L-03': {
		accept: 'Activer le micro',
		later: 'Plus tard, au doigt'
	},
	'L-04': 'Micro refusé\u00a0: tout reste possible au doigt.',
	'L-05': 'Compte à voix haute, puis dis «\u00a0stop\u00a0».',
	'L-06': 'Maintiens l’écran pour valider',
	'L-07': 'STOP · {reps}',
	'L-08': {
		text: 'Série {set} · {reps}\u00a0reps'
	},
	'L-09': 'Pas {reps}\u00a0? Dis «\u00a0non\u00a0» puis le nombre.',
	'L-10': 'Dis «\u00a0go\u00a0» ou maintiens pour enchaîner',
	REST: {
		label: 'REPOS',
		labelOver: 'PRÊT QUAND TU L’ES',
		caption: 'Prends ton temps, le coach en tient compte.',
		captionLong: 'Longue pause\u00a0? Touche Pause, rien n’est perdu.',
		startEarly: 'Démarrer maintenant',
		hint: 'Dis «\u00a0un\u00a0» ou «\u00a0go\u00a0» pour démarrer.',
		hintTouch: 'Maintiens l’écran pour démarrer',
		saved: 'Série enregistrée',
		line: 'Série {set} · {result}',
		undo: 'Annuler',
		fix: 'Corriger',
		startNow: 'Démarrer la série',
		running: 'Le repos continue\u00a0: {time}'
	},
	'L-11': {
		text: 'Il t’en restait combien\u00a0?',
		opt: 'facultatif',
		0: 'à fond',
		1: 'une de plus',
		2: 'deux de plus',
		3: 'trois de plus',
		4: 'facile'
	},
	'L-12': 'Voix coupée\u00a0: maintiens l’écran pour valider.',
	'L-13': 'Voix revenue.',
	'L-14': {
		take: 'Prends\u00a0: {equipment}'
	},
	'L-15': {
		change: '{from} → {to}\u00a0kg\u00a0: ajoute {delta}\u00a0kg par côté',
		remove: '{from} → {to}\u00a0kg\u00a0: retire {delta}\u00a0kg par côté'
	},
	'L-16': {
		title: 'En pause',
		resume: 'Reprendre la séance',
		plan: 'Voir la séance',
		finish: 'Terminer la séance',
		abandon: 'Abandonner'
	},
	'L-17': {
		text: 'Séance abandonnée'
	},
	'L-18': {
		text: 'Tu étais en pleine séance. On reprend\u00a0?',
		resume: 'Reprendre la séance',
		finish: 'Terminer la séance'
	},
	'L-19': {
		text: '{load}\u00a0kg, c’est ton max. Nouveau matériel\u00a0?',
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
		question: 'Comment c’était\u00a0?',
		easy: 'Facile',
		ok: 'Correct',
		hard: 'Dur',
		skip: 'Terminer'
	},
	'L-23': '{muscle}\u00a0: encore en récupération, prêt {day}.',
	'L-24': {
		text: 'Jour de récupération. Prochaine séance {day}.',
		action: 'M’entraîner quand même'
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
		hard: 'Difficile ici. Rapproche le téléphone.'
	},
	'L-28': {
		text: 'Retiré pour tenir en {min}\u00a0min',
		action: 'Remettre'
	},
	'L-29': {
		question: 'Où as-tu mal\u00a0?',
		effect: '{zone}\u00a0: exercices allégés pendant 2 semaines.'
	},
	/** The screen lock is lost during a session (Android battery saver, unsupported browser). */
	'L-31': 'L’écran peut s’éteindre\u00a0: allonge la mise en veille.',
	/* Free session (SEANCE-LIBRE.md §8). */
	'L-32': 'Par quoi commences-tu\u00a0?',
	'L-33': 'Exercice suivant\u00a0?',
	'L-34': {
		add: 'Ajouter un exercice',
		replace: 'Remplacer par…',
		free: 'Séance libre',
		other: 'Autre exercice',
		end: 'Terminer la séance',
		cancel: 'Annuler la séance'
	},
	'L-35': 'Rien de faisable ici avec ton matériel.',
	'L-36': 'Reprends le téléphone pour choisir.',
	'L-37': 'À toi de choisir'
} as const;

/* L8 notifications (refonte/05-notifications.md): word for word. Kept apart from STR (29 fixed entries). */
export const NOTIFY_STR = {
	rest: { title: 'Repos terminé', body: 'Série {set} sur {total} · {exercise} · {value}' },
	paused: { title: 'Séance en pause', body: '{name} · tout est gardé, reprends quand tu veux.' },
	reminder: {
		ready: 'La séance est prête quand tu veux.',
		deload: 'Semaine plus légère proposée\u00a0: moins de séries.',
		short: 'Version courte'
	},
	sheet: {
		title: 'Autoriser les notifications\u00a0?',
		reminders: 'Au plus un rappel par jour, vers {hour}, les jours prévus. Jamais la nuit.',
		session: 'Helio te prévient à la fin du repos si tu changes d’appli.',
		allow: 'Autoriser',
		later: 'Plus tard'
	},
	settings: {
		remindersLearned: 'Vers {hour} les jours prévus · au plus 1 par jour',
		remindersDefault: 'Vers {hour} (ajusté après quelques séances) · au plus 1 par jour',
		remindersPaused: 'En pause jusqu’à ta prochaine séance.',
		remindersUnavailable: 'Les rappels demandent Helio installé sur l’écran d’accueil.',
		sessionLabel: 'Prévenir en arrière-plan',
		sessionSub: 'Fin du repos et séance en pause, si tu changes d’appli.'
	},
	blocked: 'Notifications bloquées. Réactive-les dans Android › Applis › Helio › Notifications.'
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
