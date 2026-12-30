import { uncountedSessionIds, type EffectiveSet } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { addWeeks, plural, weekStart } from '$lib/progress/dates';

export const GRID_WEEKS = 26;
const NBSP = ' ';

export type WeekState = 'met' | 'partial' | 'none';

export interface RhythmCell {
	start: number;
	sessions: number;
	/** `none` = empty week (a pause): drawn as an empty cell, never as an alert. */
	state: WeekState;
	current: boolean;
	/** Accepted deload week: does not break the rhythm. */
	deload: boolean;
	/** The monthly joker covered this week: it does not break the rhythm. */
	joker: boolean;
}

export interface RhythmView {
	cells: RhythmCell[];
	/** Weeks at the goal in a row; deload and joker weeks bridge without adding. */
	streak: number;
	recent: number;
	answer: string;
}

function monthKey(at: number): string {
	const d = new Date(at);
	return `${d.getFullYear()}-${d.getMonth()}`;
}

/** Local Monday of every accepted deload (drawn as bands by the detailed charts). */
export function deloadWeeks(events: readonly HelioEvent[]): Set<number> {
	const out = new Set<number>();
	for (const e of events)
		if (e.type === 'DeloadDecision' && e.payload.decision === 'accepted')
			out.add(weekStart(e.payload.weekStart));
	return out;
}

/** Sessions per local week (a session counts in the week of its first set). */
export function sessionsPerWeek(
	sets: readonly EffectiveSet[],
	events: readonly HelioEvent[] = []
): Map<number, number> {
	const skip = uncountedSessionIds(events);
	const first = new Map<string, number>();
	for (const s of sets) {
		if (skip.has(s.sessionId)) continue;
		const t = first.get(s.sessionId);
		if (t === undefined || s.at < t) first.set(s.sessionId, s.at);
	}
	const perWeek = new Map<number, number>();
	for (const at of first.values()) {
		const w = weekStart(at);
		perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
	}
	return perWeek;
}

/**
 * Weekly rhythm: consecutive weeks where the goal is reached. Never a count of days.
 * One joker per calendar month is spent by itself on a week below the goal; accepted deload
 * weeks never break the rhythm. The current week never breaks it either (it is not over).
 */
export function rhythm(
	sets: readonly EffectiveSet[],
	events: readonly HelioEvent[],
	now: number,
	goal: number
): RhythmView {
	const perWeek = sessionsPerWeek(sets, events);
	if (perWeek.size === 0)
		return { cells: [], streak: 0, recent: 0, answer: 'Tes semaines apparaîtront ici.' };

	const deloads = deloadWeeks(events);
	const current = weekStart(now);
	const firstWeek = Math.min(...perWeek.keys());
	const jokerUsed = new Set<string>();
	const cells: RhythmCell[] = [];
	let streak = 0;

	for (let i = GRID_WEEKS - 1; i >= 0; i--) {
		const start = addWeeks(current, -i);
		if (start < firstWeek) continue;
		const sessions = perWeek.get(start) ?? 0;
		const isCurrent = i === 0;
		const state: WeekState = sessions >= goal ? 'met' : sessions > 0 ? 'partial' : 'none';
		const deload = deloads.has(start);
		let joker = false;
		if (state === 'met') streak++;
		else if (isCurrent || deload) {
			// neutral: not over yet, or a lighter week on purpose
		} else {
			const key = monthKey(start);
			if (!jokerUsed.has(key)) {
				jokerUsed.add(key);
				joker = true;
			} else streak = 0;
		}
		cells.push({ start, sessions, state, current: isCurrent, deload, joker });
	}
	const recent = cells.slice(-4).reduce((n, c) => n + c.sessions, 0);
	const answer =
		streak > 0
			? `${streak}${NBSP}${plural(streak, 'semaine', 'semaines')} au rythme d’affilée.`
			: `${recent}${NBSP}${plural(recent, 'séance', 'séances')} ces 4${NBSP}dernières semaines.`;
	return { cells, streak, recent, answer };
}

/** « 7 semaines au rythme » for S02; null when there is no rhythm yet. */
export function rhythmLabel(streak: number): string | null {
	return streak > 0 ? `${streak}${NBSP}${plural(streak, 'semaine', 'semaines')} au rythme` : null;
}
