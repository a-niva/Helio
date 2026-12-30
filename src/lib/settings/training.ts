import { templateFor } from '$lib/coach/decisions/split';
import type { Experience, Goal, HelioEvent, NewEvent, Profile } from '$lib/domain';
import { PREFERRED_DAYS_KEY, type WeekDay } from '$lib/domain/ext-l11';
import { preferredDays } from './change';
import { WEEK_SHORT } from './onboarding';

export const MIN_TRAINING_DAYS = 1;
export const MAX_TRAINING_DAYS = 6;
export const DEFAULT_DAYS: readonly WeekDay[] = [0, 2, 4];

/** What « Mon entraînement » edits. */
export interface Training {
	goal: Goal;
	experience: Experience;
	minutes: number;
	days: WeekDay[];
}

const WEEK: readonly WeekDay[] = [0, 1, 2, 3, 4, 5, 6];

const sortedDays = (days: readonly WeekDay[]): WeekDay[] => WEEK.filter((d) => days.includes(d));

/** Days from each training day to the next one, the week wrapping around. */
const gaps = (days: readonly WeekDay[]) =>
	days.map((d, i) => (days[(i + 1) % days.length] - d + 7) % 7 || 7);

/**
 * `count` days that keep as many of `days` as possible, then maximise the smallest gap.
 * Ties: the most even gaps, then the earliest days.
 */
export function adjustDays(days: readonly WeekDay[], count: number): WeekDay[] {
	const size = Math.min(MAX_TRAINING_DAYS, Math.max(MIN_TRAINING_DAYS, Math.round(count)));
	const score = (set: WeekDay[]) => [
		set.filter((d) => days.includes(d)).length,
		Math.min(...gaps(set)),
		-gaps(set).reduce((sum, g) => sum + g * g, 0),
		...set.map((d) => -d)
	];
	const better = (a: number[], b: number[]) => {
		const i = a.findIndex((v, k) => v !== b[k]);
		return i >= 0 && a[i] > b[i];
	};
	let best: WeekDay[] = [];
	// Every subset of the week (127 of them): small enough to search exhaustively.
	for (let mask = 1; mask < 128; mask++) {
		const set = WEEK.filter((d) => mask & (1 << d));
		if (set.length === size && (best.length === 0 || better(score(set), score(best)))) best = set;
	}
	return best;
}

/** Toggles a day, refusing to leave none or to fill the whole week. */
export function toggleTrainingDay(days: readonly WeekDay[], day: WeekDay): WeekDay[] {
	const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
	return next.length < MIN_TRAINING_DAYS || next.length > MAX_TRAINING_DAYS
		? sortedDays(days)
		: sortedDays(next);
}

export function trainingOf(profile: Profile, events: readonly HelioEvent[]): Training {
	const days = preferredDays(events);
	return {
		goal: profile.goal,
		experience: profile.experience,
		minutes: profile.sessionMinutes,
		days: days?.length ? sortedDays(days) : [...DEFAULT_DAYS]
	};
}

/** Events for the change from `before` to `after`; the weekly goal follows the day count only. */
export function trainingEvents(profile: Profile, before: Training, after: Training): NewEvent[] {
	if (JSON.stringify(before) === JSON.stringify(after)) return [];
	const events: NewEvent[] = [];
	const next: Profile = {
		...profile,
		goal: after.goal,
		experience: after.experience,
		sessionMinutes: after.minutes,
		// The frequency may have moved on its own (accepted proposal): only a day change resets it.
		sessionsPerWeek:
			after.days.length === before.days.length ? profile.sessionsPerWeek : after.days.length
	};
	if (JSON.stringify(next) !== JSON.stringify(profile))
		events.push({ type: 'ProfileSet', payload: { profile: next } });
	if (after.days.join() !== before.days.join())
		events.push({
			type: 'SettingChanged',
			payload: { key: PREFERRED_DAYS_KEY, value: [...after.days] }
		});
	if (after.days.length !== before.days.length)
		events.push({
			type: 'SettingChanged',
			payload: { key: 'engagement.weeklyGoal', value: after.days.length }
		});
	return events;
}

/** What the number of days means for the plan. */
export function trainingConsequence(count: number): string {
	const split = templateFor(count).includes('upper') ? 'Haut / Bas' : 'Corps entier A / B';
	return `${count}\u00a0${count > 1 ? 'séances' : 'séance'} par semaine · ${split}`;
}

/** « Lun., mer., ven. · 45 min » */
export function trainingSummary(days: readonly WeekDay[], minutes: number): string {
	const names = days.map((d, i) => (i === 0 ? WEEK_SHORT[d] : WEEK_SHORT[d].toLowerCase()));
	return `${names.join(', ')} · ${minutes}\u00a0min`;
}
