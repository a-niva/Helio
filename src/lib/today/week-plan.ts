/* Which coming session falls on which planned day: Plan must not promise Monday's session to a
   Monday that is already behind. */
import { countsAsSession, sessionTallies } from '$lib/db/views';
import type { HelioEvent } from '$lib/domain';
import { weekDayOf, type WeekCell } from './today';

export type DayStatus = 'done' | 'next' | 'later';

/** A done day has no forecast: what happened there comes from the journal. */
export type WeekPlanRow<T> =
	| { day: number; plan: null; status: 'done' }
	| { day: number; plan: T; status: Exclude<DayStatus, 'done'> };

export interface DoneSession {
	sessionId: string;
	name: string;
}

/** The last counted session of each day of this week, keyed by weekday. */
export function doneByDay(events: readonly HelioEvent[], now: number): Map<number, DoneSession> {
	const monday = new Date(now);
	monday.setHours(0, 0, 0, 0);
	monday.setDate(monday.getDate() - weekDayOf(now));
	const out = new Map<number, DoneSession>();
	for (const t of sessionTallies(events))
		if (countsAsSession(t) && t.startedAt >= monday.getTime())
			out.set(weekDayOf(t.startedAt), { sessionId: t.sessionId, name: t.name });
	return out;
}

/**
 * `plans` are the next sessions in order. They go to the open days from today on, then to the
 * passed ones (their turn comes next week). Rows stay in calendar order.
 */
export function weekPlanRows<T>(
	days: readonly number[],
	week: readonly WeekCell[],
	plans: readonly T[]
): WeekPlanRow<T>[] {
	const today = week.findIndex((c) => c.today);
	const sorted = [...days].sort((a, b) => a - b);
	const open = sorted.filter((d) => !week[d]?.done);
	const order = [...open.filter((d) => d >= today), ...open.filter((d) => d < today)];
	return sorted.map((day) =>
		week[day]?.done
			? { day, plan: null, status: 'done' }
			: { day, plan: plans[order.indexOf(day)], status: day === order[0] ? 'next' : 'later' }
	);
}
