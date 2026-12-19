import type { Equipment, Experience, Goal, NewEvent, Profile } from '$lib/domain';
import { PREFERRED_DAYS_KEY, type WeekDay } from '$lib/domain/ext-l11';
import { FAMILY_PREFS_KEY, type FamilyId, type FamilyPrefs } from '$lib/domain/ext-prefs';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { draftToEquipment, emptyDraft, type EquipmentDraft } from './equipment-draft';

export const STEP_COUNT = 5;
export type Step = 1 | 2 | 3 | 4 | 5;
export const DURATIONS = [20, 30, 45, 60] as const;
export type Duration = (typeof DURATIONS)[number];

export const WEEK_SHORT = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'] as const;
export const WEEK_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
export const WEEK_NAMES = [
	'lundi',
	'mardi',
	'mercredi',
	'jeudi',
	'vendredi',
	'samedi',
	'dimanche'
] as const;

export interface GoalChoice {
	value: Goal;
	title: string;
	sub: string;
}
export interface ExperienceChoice {
	value: Experience;
	title: string;
	sub?: string;
}

export const GOAL_CHOICES: GoalChoice[] = [
	{ value: 'strength', title: 'Gagner en force', sub: 'Peu de reps, charges lourdes' },
	{ value: 'hypertrophy', title: 'Prendre du muscle', sub: '8 à 15 reps, volume régulier' },
	{ value: 'fitness', title: 'Être en forme', sub: 'Séances variées, plus de reps' }
];

export const EXPERIENCE_CHOICES: ExperienceChoice[] = [
	{ value: 'beginner', title: 'Moins d’un an', sub: 'Helio démarre prudemment' },
	{ value: 'intermediate', title: '1 à 3 ans' },
	{ value: 'advanced', title: 'Plus de 3 ans' }
];

export interface Answers {
	goal: Goal;
	experience: Experience;
	equipment: EquipmentDraft;
	likes: FamilyPrefs;
	days: WeekDay[];
	minutes: Duration;
}

/** Everything skipped: bodyweight full body, 3 days a week (spec S01, "États"). */
export function defaultAnswers(): Answers {
	return {
		goal: 'fitness',
		experience: 'beginner',
		equipment: emptyDraft(),
		likes: {},
		days: [0, 2, 4],
		minutes: 45
	};
}

export function nextStep(step: Step): Step | null {
	return step === STEP_COUNT ? null : ((step + 1) as Step);
}

/** Neutral -> likes -> avoids -> neutral. */
export function cycleLike(likes: FamilyPrefs, id: FamilyId): FamilyPrefs {
	const out = { ...likes };
	const v = likes[id];
	if (v === undefined) out[id] = 1;
	else if (v === 1) out[id] = -1;
	else delete out[id];
	return out;
}

export function toggleDay(days: readonly WeekDay[], day: WeekDay): WeekDay[] {
	return days.includes(day)
		? days.filter((d) => d !== day)
		: ([...days, day].sort((a, b) => a - b) as WeekDay[]);
}

export function toProfile(a: Answers): Profile {
	return {
		goal: a.goal,
		experience: a.experience,
		sessionsPerWeek: Math.min(6, Math.max(1, a.days.length || 3)),
		sessionMinutes: a.minutes,
		bodyKg: null
	};
}

/** Events written when the last step is done. */
export function onboardingEvents(a: Answers): NewEvent[] {
	const profile = toProfile(a);
	const events: NewEvent[] = [
		{ type: 'ProfileSet', payload: { profile } },
		{ type: 'EquipmentChanged', payload: { equipment: draftToEquipment(a.equipment) } },
		{
			type: 'SettingChanged',
			payload: { key: PREFERRED_DAYS_KEY, value: a.days.length > 0 ? a.days : [0, 2, 4] }
		}
	];
	// Always written: a redone onboarding that clears every preference must override the old ones.
	events.push({ type: 'SettingChanged', payload: { key: FAMILY_PREFS_KEY, value: a.likes } });
	if (profile.sessionsPerWeek !== DEFAULT_SETTINGS.engagement.weeklyGoal)
		events.push({
			type: 'SettingChanged',
			payload: { key: 'engagement.weeklyGoal', value: profile.sessionsPerWeek }
		});
	return events;
}

export function answersFrom(
	profile: Profile | null,
	equipment: Equipment | null,
	days: WeekDay[] | null,
	draft: EquipmentDraft,
	likes: FamilyPrefs = {}
): Answers {
	const base = defaultAnswers();
	if (!profile) return { ...base, equipment: draft };
	const minutes = (DURATIONS as readonly number[]).includes(profile.sessionMinutes)
		? (profile.sessionMinutes as Duration)
		: base.minutes;
	void equipment;
	return {
		goal: profile.goal,
		experience: profile.experience,
		equipment: draft,
		likes: { ...likes },
		days: days ?? base.days,
		minutes
	};
}
