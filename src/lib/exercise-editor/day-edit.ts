/* A change made on the Plan tab: the exercise list of one coming day. Stored in the journal as a
   `SettingChanged` event under a key the settings ignore. */
import { countsAsSession, sessionTallies } from '$lib/db/views';
import type { HelioEvent, NewEvent, SessionPlan } from '$lib/domain';
import { assemblePlan, entriesOf, type Entry } from './edits';

export const DAY_EDIT_KEY = 'plan.dayEdit';

interface DayEditValue {
	/** Local day, YYYY-MM-DD. */
	date: string;
	/** Name of the edited session: if the rotation shifts, the edit does not move to another one. */
	name: string;
	/** null = back to the coach's proposal. */
	entries: Entry[] | null;
}

export function localDate(at: number): string {
	const d = new Date(at);
	const two = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Date of the next `day` (Monday = 0), today included unless its session is already done. */
export function nextDateOf(day: number, now: number, doneToday: boolean): string {
	const d = new Date(now);
	let ahead = (day - ((d.getDay() + 6) % 7) + 7) % 7;
	if (ahead === 0 && doneToday) ahead = 7;
	d.setDate(d.getDate() + ahead);
	return localDate(d.getTime());
}

export function dayEditEvent(date: string, name: string, entries: Entry[] | null): NewEvent {
	const value: DayEditValue = { date, name, entries };
	return { type: 'SettingChanged', payload: { key: DAY_EDIT_KEY, value } };
}

/** The list saved for that date and session, unless a session done since has used it up. */
export function readDayEdit(
	events: readonly HelioEvent[],
	date: string,
	name: string,
	now: number
): Entry[] | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type !== 'SettingChanged' || e.payload.key !== DAY_EDIT_KEY) continue;
		const v = e.payload.value as Partial<DayEditValue> | null;
		if (v?.date !== date || v.name !== name) continue;
		if (!Array.isArray(v.entries)) return null;
		const used = sessionTallies(events).some(
			(t) => !t.free && countsAsSession(t) && t.startedAt > e.at && t.startedAt <= now
		);
		return used ? null : v.entries;
	}
	return null;
}

/**
 * The saved list, with the coach's up-to-date block for every exercise the user did not change
 * (matched by exercise, so loads still progress).
 */
export function mergeDayEntries(saved: readonly Entry[], fresh: readonly Entry[]): Entry[] {
	return saved.map((e) => {
		if (e.touched) return e;
		const now = fresh.find((f) => f.block.exerciseId === e.block.exerciseId);
		return now ? { ...now, key: e.key } : e;
	});
}

/** The coach's plan of a day with what the user saved for it; `plan` itself when nothing was. */
export function applyDayEdit(
	plan: SessionPlan,
	events: readonly HelioEvent[],
	date: string,
	now: number
): SessionPlan {
	const saved = readDayEdit(events, date, plan.name, now);
	return saved?.length ? assemblePlan(plan, mergeDayEntries(saved, entriesOf(plan))) : plan;
}
