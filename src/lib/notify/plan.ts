/* Builds the reminder plan the page hands to the service worker (pure, no DOM). */
import type { HelioEvent } from '../domain/events';
import type { ReminderPlan, ShownReminder } from '../domain/ext-l8';
import {
	DEFAULT_HOUR,
	MAX_IGNORED,
	dayKey,
	ignoredStreak,
	reminderText,
	usualHour,
	type ReminderView
} from './policy';

export const PLAN_DAYS = 7;

/** Start time of every session in the journal. */
export function sessionStarts(events: readonly HelioEvent[]): number[] {
	const out: number[] = [];
	for (const e of events) if (e.type === 'SessionStarted') out.push(e.at);
	return out;
}

/** Local weekday, 0 = Monday. */
function weekDay(at: number): number {
	return (new Date(at).getDay() + 6) % 7;
}

export interface PlanInput {
	now: number;
	events: readonly HelioEvent[];
	/** Reminders on, permission granted and Periodic Background Sync available. */
	enabled: boolean;
	/** Training days chosen at onboarding (0 = Monday), null when unknown. */
	days: readonly number[] | null;
	shown: readonly ShownReminder[];
	view: ReminderView | null;
}

export function buildReminderPlan(i: PlanInput): ReminderPlan {
	const starts = sessionStarts(i.events).filter((t) => t <= i.now);
	const sessionDays = starts.map(dayKey);
	const hour = usualHour(starts) ?? DEFAULT_HOUR;
	const minutes = Math.round(hour * 60);
	const text = i.view ? reminderText(i.view) : null;
	const days: ReminderPlan['days'] = [];
	if (i.enabled && text && i.days?.length)
		for (let k = 0; k < PLAN_DAYS; k++) {
			const at = new Date(i.now);
			at.setDate(at.getDate() + k);
			if (i.days.includes(weekDay(at.getTime())))
				days.push({ day: dayKey(at.getTime()), minutes, ...text });
		}
	return {
		writtenAt: i.now,
		enabled: i.enabled,
		paused: false,
		lastSessionDay: sessionDays.length ? sessionDays.reduce((a, b) => (b > a ? b : a)) : null,
		ignoredStreak: ignoredStreak(i.shown, sessionDays),
		days
	};
}

/** Three reminders in a row went unanswered: they stay paused until the next session. */
export function remindersPaused(
	events: readonly HelioEvent[],
	shown: readonly ShownReminder[]
): boolean {
	return ignoredStreak(shown, sessionStarts(events).map(dayKey)) >= MAX_IGNORED;
}
