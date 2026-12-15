import type { EffectiveSet } from '$lib/db';
import { addWeeks, plural, weekStart } from './dates';

export const GRID_WEEKS = 26;

export type WeekState = 'met' | 'partial' | 'none';

export interface WeekCell {
	start: number;
	sessions: number;
	state: WeekState;
	current: boolean;
}

export interface RegularityView {
	cells: WeekCell[];
	/** Consecutive weeks at the rhythm, ending with the last complete week (or this one when done). */
	streak: number;
	recent: number;
	answer: string;
}

/** Weeks of the last six months: at the weekly goal, partial, or paused (empty cell). Never a count of missed days. */
export function regularity(
	sets: readonly EffectiveSet[],
	now: number,
	goal: number
): RegularityView {
	const sessionAt = new Map<string, number>();
	for (const s of sets) {
		const t = sessionAt.get(s.sessionId);
		if (t === undefined || s.at < t) sessionAt.set(s.sessionId, s.at);
	}
	const perWeek = new Map<number, number>();
	for (const at of sessionAt.values()) {
		const w = weekStart(at);
		perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
	}
	if (perWeek.size === 0)
		return { cells: [], streak: 0, recent: 0, answer: 'Tes semaines apparaîtront ici.' };

	const current = weekStart(now);
	const firstWeek = Math.min(...perWeek.keys());
	const cells: WeekCell[] = [];
	for (let i = GRID_WEEKS - 1; i >= 0; i--) {
		const start = addWeeks(current, -i);
		if (start < firstWeek) continue;
		const sessions = perWeek.get(start) ?? 0;
		cells.push({
			start,
			sessions,
			state: sessions >= goal ? 'met' : sessions > 0 ? 'partial' : 'none',
			current: i === 0
		});
	}
	let streak = 0;
	for (let i = cells.length - 1; i >= 0; i--) {
		const c = cells[i];
		if (c.state === 'met') streak++;
		else if (c.current) continue;
		else break;
	}
	const recent = cells.slice(-4).reduce((n, c) => n + c.sessions, 0);
	const answer =
		streak > 0
			? `${streak}\u00a0${plural(streak, 'semaine', 'semaines')} au rythme d'affilée.`
			: `${recent}\u00a0${plural(recent, 'séance', 'séances')} ces 4\u00a0dernières semaines.`;
	return { cells, streak, recent, answer };
}
