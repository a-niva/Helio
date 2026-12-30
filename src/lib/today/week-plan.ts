/* Which coming session falls on which planned day: Plan must not promise Monday's session to a
   Monday that is already behind. */
import type { WeekCell } from './today';

export type DayStatus = 'done' | 'next' | 'later';

export interface WeekPlanRow<T> {
	day: number;
	plan: T;
	status: DayStatus;
}

/**
 * `plans` are the next sessions in order. They go to the open days from today on, then to the
 * others (their turn comes next week). Rows stay in calendar order.
 */
export function weekPlanRows<T>(
	days: readonly number[],
	week: readonly WeekCell[],
	plans: readonly T[]
): WeekPlanRow<T>[] {
	const today = week.findIndex((c) => c.today);
	const sorted = [...days].sort((a, b) => a - b);
	const open = sorted.filter((d) => d >= today && !week[d]?.done);
	const order = [...open, ...sorted.filter((d) => !open.includes(d))];
	return sorted.map((day) => ({
		day,
		plan: plans[order.indexOf(day)],
		status: week[day]?.done ? 'done' : day === order[0] ? 'next' : 'later'
	}));
}
