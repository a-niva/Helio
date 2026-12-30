export type Params = Record<string, string | number>;

/** French reason templates, one per `reasonKey`. Each renders to fewer than 25 words. */
export const TEMPLATES: Record<string, string> = {
	'load.up':
		'À {to}, tu devrais tenir {reps} reps {tenths} fois sur 10. On passe de {from} à {to}.',
	'load.hold': 'On garde {load} : la charge suivante est encore juste. Vise {reps} reps par série.',
	'load.ease':
		'{load} tenus : on garde la charge. Vise {reps} reps pour finir avec {rir} en réserve.',
	'load.lower':
		'À {from}, finir tes {reps} reps avec {rir} en réserve n’est pas assez sûr. On descend à {to}.',
	'load.cold':
		'Première fois ici : charge prudente de {load}, corrigée dès la série suivante selon ta réserve.',
	'load.cold.seed':
		'Estimé depuis {from} avec une marge de prudence : {load}, à confirmer dès la première série.',
	'load.after_failure':
		'Une série sous la fourchette : pas de hausse. On garde {load} et on vise {reps} reps.',
	'load.down':
		'Plusieurs séries bien sous la fourchette : on redescend à {load} pour retrouver de bonnes reps.',
	'load.step_halved':
		'Trois hausses refusées : le pas est réduit de moitié. Montée à {to} après deux séances réussies.',
	'load.big_step':
		'Le palier suivant est trop grand : fourchette élargie jusqu’à {max} reps avant de monter.',
	'load.return': 'Reprise en douceur : {load}, avec des reps en bas de fourchette.',
	'load.caution': 'Zone {zone} signalée : charge réduite d’un cran et réserve +2 pendant 14 jours.',
	'load.locked': 'Cet exercice n’est plus ajusté : mêmes valeurs que la dernière fois.',
	'load.freeze': 'Charge de la semaine élevée : pas de hausse, on garde {load}.',
	'load.capped.reps': '{ex} à {load}, ton maximum : on ajoute des reps, jusqu’à {max}.',
	'load.capped.tempo': '{ex} à {load}, ton maximum. On passe à 3 s en descente.',
	'load.capped.pause': '{ex} à {load}, ton maximum. On ajoute 1 s de pause au point le plus dur.',
	'load.capped.variant':
		'{ex} à {load}, ton maximum : place à une variante plus difficile, {variant}.',
	'load.capped.unilateral':
		'{ex} à {load}, ton maximum : descente de 4 s et pause de 2 s pour durcir encore.',
	'load.capped.top': '{ex} au dernier barreau : on garde le tempo lent et on pousse les reps.',
	'bw.reps': '{ex} : on monte les reps, jusqu’à {max}, avant de durcir l’exercice.',
	'bw.tempo': '{ex} : haut de fourchette deux fois de suite. On passe à 3 s en descente.',
	'bw.pause': '{ex} : on ajoute 1 s de pause au point le plus dur.',
	'bw.variant': '{ex} est maîtrisé : place à une variante plus difficile, {variant}.',
	'bw.unilateral': '{ex} : descente de 4 s et pause de 2 s pour durcir encore.',
	'bw.top': '{ex} au dernier barreau : on garde le tempo lent et on pousse les reps.',
	'sets.up':
		'Volume en hausse d’une série cette semaine, tant que la progression suit : {sets} séries.',
	'sets.down': 'Volume réduit à {sets} séries : récupération ou temps disponible.',
	'frequency.change':
		'Tu t’entraînes {real} fois par semaine depuis 3 semaines : passer le plan à {n} séances ?',
	'reps.up': 'Dernière fois {last} reps : vise {reps} aujourd’hui avant de durcir l’exercice.',
	'reps.cold': 'Départ prudent : {reps} reps par série, la réserve te sera demandée.',
	'reps.return': 'Reprise en douceur : cibles à 90\u00a0%, soit {reps} reps.',
	'reps.caution':
		'Zone {zone} signalée : exercice allégé d’un cran et réserve +2 pendant 14 jours.',
	'reps.after_failure': 'Une série sous la fourchette : pas de progression, on revise {reps} reps.',
	'reps.variant':
		'Variante suivante : {variant}. On repart à {reps} reps avec une réserve confortable.',
	'hold.up': 'Toutes les séries tenues : on ajoute 5 s, cible {hold} s.',
	'hold.hold':
		'Maintien à {hold} s : vise la cible sur toutes les séries avant d’ajouter du temps.',
	'hold.cold': 'Départ prudent : {hold} s par série, ajusté selon ta réserve.',
	'hold.variant': 'Au-delà de 60 s, on passe à une variante plus difficile : {variant}.',
	'hold.max': 'Maintien de 60 s atteint, pas de variante plus dure disponible : on garde 60 s.',
	'hold.return': 'Reprise en douceur : maintien à 90\u00a0%, soit {hold} s.',
	'hold.caution': 'Zone {zone} signalée : maintien réduit à {hold} s pendant 14 jours.',
	'hold.after_failure': 'Une série écourtée : pas d’ajout, on revise {hold} s.',
	'adjust.failure': 'Série sous la fourchette : la suivante passe à {load}.',
	'adjust.failure.reps': 'Série sous la fourchette : vise {reps} reps pour la suivante.',
	'adjust.exceed': 'Plus de 2 reps au-dessus de la fourchette : la suivante passe à {load}.',
	'adjust.exceed.capped':
		'Tu dépasses la fourchette à ta charge maximale : descente en 3 s pour la suite.',
	'adjust.exceed.tempo':
		'Plus de 2 reps au-dessus de la fourchette : descente en 3 s pour la suite, la charge montera à la prochaine séance.',
	'adjust.variable': 'Réserve de {rir} au lieu de {target} : la prochaine série passe à {load}.',
	'adjust.bonus': 'Tu es en forme et au-dessus de la fourchette : une série bonus est possible.',
	'adjust.hold': 'Maintien écourté : vise {hold} s pour la suite.',
	'plateau.range':
		'Pas de progrès depuis 3 séances : essaie {min}–{max} reps pour relancer la progression.',
	'deload.due':
		'Environ {weeks} semaines d’effort : allègement proposé, volume −40\u00a0% et réserve +2.',
	'deload.signal.drop':
		'Performances en baisse de plus de 7\u00a0% sur 2 séances : allègement anticipé proposé.',
	'deload.signal.overload':
		'Semaine chargée et séances jugées dures : allègement proposé, volume gelé.',
	'swap.start': 'Départ estimé depuis {from}, avec une marge de prudence : {value}.',
	'swap.start.cold':
		'Nouvel exercice : valeurs prudentes, {value}, ajustées dès la première série.',
	'swap.start.history': 'Tu l’as déjà fait : on repart de ta dernière progression, {value}.'
};

export function render(key: string, params: Params): string {
	const t = TEMPLATES[key] ?? 'Valeur proposée d’après ton historique.';
	const out = t.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? ''));
	return out.replace(' 10 fois sur 10', ' à coup sûr');
}
