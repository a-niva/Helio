import { countsAsSession, sessionTallies } from '$lib/db';
import type { HelioEvent, NewEvent, Profile } from '$lib/domain';
import { PREFERRED_DAYS_KEY, type WeekDay } from '$lib/domain/ext-l11';
import { adjustDays, DEFAULT_DAYS } from '$lib/settings/training';

const DAY_MS = 86_400_000;
export const PRACTICE_WEEKS = 3;
const MIN_SESSIONS = 3;

export type CycleCell = 'done' | 'now' | 'todo' | 'light';

export interface CycleView {
	/** Week shown as « Semaine {week} sur {total} » (past `total`: alone), null during the deload week. */
	week: number | null;
	total: number;
	deload: boolean;
	/** One cell per training week, then the deload week. */
	cells: CycleCell[];
}

/** Cycle of `threshold` weeks followed by a deload week (hatched). */
export function cycleView(d: {
	active: boolean;
	weeksSince: number;
	threshold: number;
}): CycleView {
	const total = Math.max(1, d.threshold);
	const current = Math.max(0, d.weeksSince) + 1;
	const cells: CycleCell[] = Array.from({ length: total }, (_, i) =>
		d.active || i + 1 < current ? 'done' : i + 1 === current ? 'now' : 'todo'
	);
	cells.push('light');
	return { week: d.active ? null : current, total, deload: d.active, cells };
}

export interface FrequencyProposal {
	from: number;
	to: number;
	/** Sessions actually finished over the last weeks. */
	done: number;
}

/** Real practice over the last 3 weeks vs the profile; a gap of at least 1 triggers a proposal. */
export function frequencyProposal(
	events: readonly HelioEvent[],
	now: number,
	planned: number
): FrequencyProposal | null {
	const since = now - PRACTICE_WEEKS * 7 * DAY_MS;
	const done = sessionTallies(events).filter(
		(t) => countsAsSession(t) && t.endedAt !== null && t.endedAt > since && t.endedAt <= now
	).length;
	if (done < MIN_SESSIONS) return null;
	const to = Math.min(6, Math.max(1, Math.round(done / PRACTICE_WEEKS)));
	return Math.abs(to - planned) >= 1 ? { from: planned, to, done } : null;
}

/**
 * Events recorded when the user accepts the change: the profile with the new frequency and, when
 * the current training days are passed (null: none stored), those days adjusted to match.
 */
export function acceptFrequencyEvents(
	profile: Profile,
	to: number,
	days?: readonly WeekDay[] | null
): NewEvent[] {
	const events: NewEvent[] = [
		{ type: 'ProfileSet', payload: { profile: { ...profile, sessionsPerWeek: to } } },
		{ type: 'SettingChanged', payload: { key: 'engagement.weeklyGoal', value: to } }
	];
	if (days !== undefined)
		events.push({
			type: 'SettingChanged',
			payload: { key: PREFERRED_DAYS_KEY, value: adjustDays(days ?? DEFAULT_DAYS, to) }
		});
	return events;
}
