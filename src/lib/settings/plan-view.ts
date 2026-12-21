import { EXERCISES, exerciseById } from '$lib/catalog';
import type { Equipment, HelioEvent, Profile, SessionPlan, Settings } from '$lib/domain';
import { DEFAULT_SETTINGS } from '$lib/domain';
import type { WeekDay } from '$lib/domain/ext-l11';
import { coachEngine } from '$lib/coach';
import { WEEK_LETTERS } from './onboarding';

export interface WeekRow {
	day: WeekDay;
	letter: string;
	title: string;
	sub: string;
}

/** Session names for the week: "Corps entier A" then "Corps entier B", alternating. */
export function sessionNames(base: string, count: number): string[] {
	const m = /^(.*\s)([A-Z])$/.exec(base);
	if (!m) return Array.from({ length: count }, () => base);
	const start = m[2].charCodeAt(0);
	return Array.from({ length: count }, (_, i) => `${m[1]}${String.fromCharCode(start + (i % 2))}`);
}

export interface TonPlan {
	plan: SessionPlan;
	week: WeekRow[];
}

/** Sub-line of a day: its first exercises, so each day of the typical week reads as its own. */
const exerciseList = (plan: SessionPlan) =>
	plan.blocks
		.map((b) => exerciseById(b.exerciseId)?.name ?? b.exerciseId)
		.slice(0, 5)
		.join(', ');

/** The typical week planned by the coach, one real session per day (S25). */
export function buildTonPlan(input: {
	now: number;
	events: readonly HelioEvent[];
	equipment: Equipment;
	profile: Profile;
	days: readonly WeekDay[];
	settings?: Settings;
}): TonPlan {
	const plans = coachEngine.planWeek(
		{
			now: input.now,
			events: input.events,
			catalog: EXERCISES,
			equipment: input.equipment,
			settings: input.settings ?? DEFAULT_SETTINGS
		},
		{ availableMin: input.profile.sessionMinutes, count: Math.max(1, input.days.length) }
	);
	const week = input.days.map((day, i) => ({
		day,
		letter: WEEK_LETTERS[day],
		title: plans[i].name,
		sub: exerciseList(plans[i])
	}));
	return { plan: plans[0], week };
}
