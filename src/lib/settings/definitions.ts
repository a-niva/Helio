import type { Settings } from '$lib/domain';
import type { CueId } from '$lib/domain/ext-cues';
import { NOTIFY_STR } from '$lib/ui/strings.fr';

/** Dotted keys of `Settings` that Réglages (S19) edits. */
export type SettingKey =
	| 'coach.autonomy'
	| 'coach.progression'
	| 'coach.loadStrategy'
	| 'coach.askRir'
	| 'coach.deloads'
	| 'voice.enabled'
	| 'voice.engine'
	| 'voice.countingHint'
	| 'voice.nextSetAnnouncement'
	| 'voice.personalMappings'
	| 'voice.log'
	| `voice.cue.${CueId}`
	| 'session.rest'
	| 'session.fixedRestS'
	| 'session.autoAdvance'
	| 'session.autoPosture'
	| 'session.holdCountdownS'
	| 'session.loadDisplay'
	| 'session.notify'
	| 'feedback.silent'
	| 'feedback.sounds'
	| 'feedback.haptics'
	| 'feedback.volume'
	| 'engagement.weeklyGoal'
	| 'engagement.reminders'
	| 'display.counterSize'
	| 'display.hand'
	| 'display.unit'
	| 'data.lastExportAt';

export interface Option {
	value: string | number;
	label: string;
}

export type RowDef =
	| { kind: 'theme'; id: string; label: string }
	| { kind: 'toggle'; key: SettingKey; label: string; sub?: string }
	| { kind: 'choice'; key: SettingKey; label: string; options: Option[] }
	| {
			kind: 'stepper';
			key: SettingKey;
			label: string;
			min: number;
			max: number;
			step: number;
			unit?: string;
			sub?: string;
			/** Text link under the row, to the screen that goes with it. */
			link?: { label: string; href: string };
			/** Shown only when another setting has this value. */
			when?: { key: SettingKey; equals: string | number | boolean };
	  }
	| { kind: 'link'; id: string; label: string; href: string }
	| { kind: 'data'; id: string };

export interface GroupDef {
	id: string;
	label: string;
	rows: RowDef[];
}

export const SETTING_GROUPS: GroupDef[] = [
	{
		id: 'affichage',
		label: 'Affichage',
		rows: [
			{ kind: 'theme', id: 'display.theme', label: 'Thème' },
			{
				kind: 'choice',
				key: 'display.counterSize',
				label: 'Taille du compteur',
				options: [
					{ value: 'large', label: 'Grande' },
					{ value: 'huge', label: 'Énorme' }
				]
			},
			{
				kind: 'choice',
				key: 'display.hand',
				label: 'Main dominante',
				options: [
					{ value: 'left', label: 'Gauche' },
					{ value: 'right', label: 'Droite' }
				]
			},
			{
				kind: 'choice',
				key: 'display.unit',
				label: 'Unité',
				options: [{ value: 'kg', label: 'kg' }]
			}
		]
	},
	{
		id: 'voix',
		label: 'Voix',
		rows: [
			{ kind: 'toggle', key: 'voice.enabled', label: 'Compter à la voix' },
			{
				kind: 'choice',
				key: 'voice.engine',
				label: 'Moteur',
				options: [
					{ value: 'vosk', label: 'Vosk (hors ligne)' },
					{ value: 'webspeech', label: 'Navigateur' }
				]
			},
			{
				kind: 'choice',
				key: 'voice.countingHint',
				label: 'Consigne de comptage',
				options: [
					{ value: 'each_rep', label: 'Chaque rep' },
					{ value: 'total_only', label: 'Total seulement' }
				]
			},
			{ kind: 'link', id: 'voice-test', label: 'Test de la voix', href: '/test-voix' },
			{ kind: 'toggle', key: 'voice.log', label: 'Journal vocal', sub: '200 derniers événements' }
		]
	},
	{
		// What the app says during a session. Each cue is short and said once, never over a set.
		id: 'annonces',
		label: 'Annonces vocales',
		rows: [
			{
				kind: 'choice',
				key: 'voice.nextSetAnnouncement',
				label: 'Série suivante, en fin de repos',
				options: [
					{ value: 'voice', label: 'Voix' },
					{ value: 'sound', label: 'Son seul' },
					{ value: 'none', label: 'Rien' }
				]
			},
			{
				kind: 'toggle',
				key: 'voice.cue.restCountdown',
				label: 'Fin du repos',
				sub: '« Dix secondes » avant la reprise'
			},
			{
				kind: 'toggle',
				key: 'voice.cue.nextExercise',
				label: 'Exercice suivant',
				sub: 'Annoncé pendant le repos'
			},
			{
				kind: 'toggle',
				key: 'voice.cue.confirmTotal',
				label: 'Total en cas de doute',
				sub: '« 8, c’est noté » si la voix a hésité'
			},
			{
				kind: 'toggle',
				key: 'voice.cue.holdMarks',
				label: 'Repères des maintiens',
				sub: '« Moitié », puis 5, 4, 3, 2, 1'
			},
			{
				kind: 'toggle',
				key: 'voice.cue.sideSwitch',
				label: 'Changement de côté',
				sub: '« Côté droit » en unilatéral'
			}
		]
	},
	{
		id: 'sons',
		label: 'Sons et vibrations',
		rows: [
			{
				kind: 'toggle',
				key: 'feedback.silent',
				label: 'Mode silencieux',
				sub: 'Ni son ni voix, vibrations seules'
			},
			{ kind: 'toggle', key: 'feedback.sounds', label: 'Sons' },
			{
				kind: 'choice',
				key: 'feedback.volume',
				label: 'Volume',
				options: [
					{ value: 'low', label: 'Faible' },
					{ value: 'medium', label: 'Moyen' },
					{ value: 'high', label: 'Fort' }
				]
			},
			{ kind: 'toggle', key: 'feedback.haptics', label: 'Vibrations' }
		]
	},
	{
		id: 'seance',
		label: 'Séance',
		rows: [
			{
				kind: 'choice',
				key: 'session.rest',
				label: 'Repos',
				options: [
					{ value: 'learned', label: 'Appris' },
					{ value: 'fixed', label: 'Durée fixe' }
				]
			},
			{
				kind: 'stepper',
				key: 'session.fixedRestS',
				label: 'Durée du repos',
				min: 30,
				max: 300,
				step: 15,
				unit: 's',
				when: { key: 'session.rest', equals: 'fixed' }
			},
			{
				kind: 'toggle',
				key: 'session.autoAdvance',
				label: 'Démarrer la série automatiquement à la fin du repos'
			},
			{ kind: 'toggle', key: 'session.autoPosture', label: 'Bascule posé / en main automatique' },
			{ kind: 'toggle', key: 'session.notify', label: NOTIFY_STR.settings.sessionLabel },
			{
				kind: 'choice',
				key: 'session.holdCountdownS',
				label: 'Décompte isométrique',
				options: [
					{ value: 3, label: '3 s' },
					{ value: 5, label: '5 s' },
					{ value: 0, label: 'Aucun' }
				]
			},
			{
				kind: 'choice',
				key: 'session.loadDisplay',
				label: 'Affichage des charges',
				options: [
					{ value: 'per_implement', label: 'Par haltère' },
					{ value: 'total', label: 'Total' }
				]
			}
		]
	},
	{
		id: 'coach',
		label: 'Coach',
		rows: [
			{
				kind: 'choice',
				key: 'coach.autonomy',
				label: 'Autonomie',
				options: [
					{ value: 'logbook', label: 'Carnet' },
					{ value: 'coach', label: 'Coach' },
					{ value: 'pilot', label: 'Pilote' }
				]
			},
			{
				kind: 'choice',
				key: 'coach.progression',
				label: 'Progression',
				options: [
					{ value: 'cautious', label: 'Prudente' },
					{ value: 'standard', label: 'Standard' },
					{ value: 'ambitious', label: 'Ambitieuse' }
				]
			},
			{
				kind: 'choice',
				key: 'coach.loadStrategy',
				label: 'Stratégie de charge',
				options: [
					{ value: 'fixed', label: 'Fixe' },
					{ value: 'variable', label: 'Variable' }
				]
			},
			{
				kind: 'choice',
				key: 'coach.askRir',
				label: 'Demander la réserve',
				options: [
					{ value: 'always', label: 'Toujours' },
					{ value: 'loaded_only', label: 'Exercices chargés' },
					{ value: 'never', label: 'Jamais' }
				]
			},
			{
				kind: 'choice',
				key: 'coach.deloads',
				label: 'Allègements',
				options: [
					{ value: 'auto', label: 'Automatiques' },
					{ value: 'proposed', label: 'Proposés' },
					{ value: 'never', label: 'Jamais' }
				]
			},
			{ kind: 'link', id: 'coach-journal', label: 'Journal du coach', href: '/journal-coach' },
			{ kind: 'link', id: 'equipment', label: 'Mon matériel', href: '/materiel' }
		]
	},
	{
		id: 'engagement',
		label: 'Engagement',
		rows: [
			{
				kind: 'stepper',
				key: 'engagement.weeklyGoal',
				label: 'Objectif hebdomadaire',
				min: 1,
				max: 6,
				step: 1,
				unit: 'séances',
				sub: 'Compte les séances, sans changer les jours',
				link: { label: 'Choisir mes jours', href: '/entrainement' }
			},
			{ kind: 'toggle', key: 'engagement.reminders', label: 'Rappels' }
		]
	},
	{ id: 'donnees', label: 'Données', rows: [{ kind: 'data', id: 'data' }] }
];

/** Every definition that edits a journal setting. */
export function settingRows(): Extract<RowDef, { key: SettingKey }>[] {
	return SETTING_GROUPS.flatMap((g) => g.rows).filter(
		(r): r is Extract<RowDef, { key: SettingKey }> => 'key' in r
	);
}

export function settingAt(settings: Settings, key: SettingKey | string): unknown {
	let node: unknown = settings;
	for (const seg of key.split('.')) {
		if (typeof node !== 'object' || node === null) return undefined;
		node = (node as Record<string, unknown>)[seg];
	}
	return node;
}

/** Is `value` acceptable for this key? Unknown keys are refused. */
export function isValidSetting(key: string, value: unknown): boolean {
	if (key === 'data.lastExportAt')
		return value === null || (typeof value === 'number' && value >= 0);
	if (key === 'voice.personalMappings')
		return (
			Array.isArray(value) &&
			value.every(
				(m) =>
					typeof m === 'object' &&
					m !== null &&
					typeof (m as { word: unknown }).word === 'string' &&
					Number.isInteger((m as { n: unknown }).n)
			)
		);
	const row = settingRows().find((r) => r.key === key);
	if (!row) return false;
	switch (row.kind) {
		case 'toggle':
			return typeof value === 'boolean';
		case 'choice':
			return row.options.some((o) => o.value === value);
		case 'stepper':
			return typeof value === 'number' && value >= row.min && value <= row.max;
	}
}
