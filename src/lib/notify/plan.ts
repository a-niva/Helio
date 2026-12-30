/* Builds the reminder plan the page hands to the service worker (pure, no DOM). */
import { countsAsSession, sessionTallies } from '../db/views/tally';
import type { HelioEvent } from '../domain/events';
import { PAST_PREFIX } from '../past/ids';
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

/** Starts that say something about the usual hour: a session recorded after the fact has none. */
export function habitStarts(events: readonly HelioEvent[]): number[] {
	return sessionStarts(
		events.filter(
			(e) => e.type !== 'SessionStarted' || !e.payload.sessionId.startsWith(PAST_PREFIX)
		)
	);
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
	/** The next session, with the coach's line for it. */
	view: ReminderView | null;
	/** The next sessions in order (`planWeek`): sessions alternate from one planned day to the next. */
	week?: readonly Pick<ReminderView, 'name' | 'durationMin'>[];
}

export function buildReminderPlan(i: PlanInput): ReminderPlan {
	const starts = sessionStarts(i.events).filter((t) => t <= i.now);
	const sessionDays = starts.map(dayKey);
	// A day is done with a session that counts, or one under way: a false start keeps its reminder.
	const doneDays = sessionTallies(i.events)
		.filter((t) => t.startedAt <= i.now && (t.status === 'running' || countsAsSession(t)))
		.map((t) => dayKey(t.startedAt));
	const hour = usualHour(habitStarts(i.events).filter((t) => t <= i.now)) ?? DEFAULT_HOUR;
	const minutes = Math.round(hour * 60);
	const days: ReminderPlan['days'] = [];
	if (i.enabled && i.view && i.days?.length)
		for (let k = 0; k < PLAN_DAYS; k++) {
			const at = new Date(i.now);
			at.setDate(at.getDate() + k);
			const day = dayKey(at.getTime());
			// Once today is done, the next session goes to the following planned day.
			if (!i.days.includes(weekDay(at.getTime())) || doneDays.includes(day)) continue;
			// Only the next planned day carries the coach's line: it is not known further ahead.
			const session = days.length && i.week?.length ? i.week[days.length % i.week.length] : i.view;
			const view = days.length
				? { name: session.name, durationMin: session.durationMin, change: null, deload: false }
				: i.view;
			days.push({ day, minutes, ...reminderText(view) });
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
