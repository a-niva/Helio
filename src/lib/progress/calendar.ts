import { fmtDateLong, fmtMonth } from '$lib/ui/format';
import { weekStart } from './dates';
import type { HistorySession } from './history';
import { plural } from './dates';

export type DayState = 'none' | 'done' | 'record';

export interface CalendarDay {
	/** Local midnight. */
	at: number;
	day: number;
	inMonth: boolean;
	today: boolean;
	future: boolean;
	/** A training day of the plan, still to come. */
	planned: boolean;
	sessions: HistorySession[];
	state: DayState;
	label: string;
}

export interface MonthSummary {
	sessions: number;
	records: number;
	weeksMet: number;
	weeksTotal: number;
	text: string;
}

export interface CalendarMonth {
	start: number;
	title: string;
	weeks: CalendarDay[][];
	summary: MonthSummary;
}

const NBSP = ' ';

export function startOfDay(at: number): number {
	const d = new Date(at);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}

/** First day of the month, local midnight. */
export function monthStart(at: number): number {
	const d = new Date(at);
	return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

export function addMonths(at: number, n: number): number {
	const d = new Date(monthStart(at));
	return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
}

/** Midnights of the grid: whole weeks from the Monday on or before the 1st to the Sunday after the end. */
export function monthGrid(at: number): number[][] {
	const first = new Date(monthStart(at));
	const month = first.getMonth();
	const weeks: number[][] = [];
	const cur = new Date(weekStart(first.getTime()));
	do {
		const row: number[] = [];
		for (let i = 0; i < 7; i++) {
			row.push(cur.getTime());
			cur.setDate(cur.getDate() + 1);
		}
		weeks.push(row);
	} while (cur.getMonth() === month);
	return weeks;
}

/** "mardi 12 décembre, Corps entier A, record". */
export function dayLabel(
	at: number,
	sessions: readonly HistorySession[],
	planned: boolean
): string {
	const parts = [fmtDateLong(at)];
	for (const s of sessions) parts.push(s.name);
	if (sessions.some((s) => s.records > 0)) parts.push('record');
	else if (sessions.length === 0 && planned) parts.push('séance prévue');
	return parts.join(', ');
}

/**
 * Month view of the history: sessions per day (record wins), today, planned days to come
 * (`plannedDays`: 0 = Monday), and the summary « n séances · r records · s/t semaines au rythme ».
 */
export function calendarMonth(o: {
	at: number;
	now: number;
	sessions: readonly HistorySession[];
	plannedDays?: readonly number[] | null;
	goal: number;
}): CalendarMonth {
	const start = monthStart(o.at);
	const month = new Date(start).getMonth();
	const today = startOfDay(o.now);
	const byDay = new Map<number, HistorySession[]>();
	const perWeek = new Map<number, number>();
	for (const s of o.sessions) {
		const d = startOfDay(s.startedAt);
		const list = byDay.get(d);
		if (list) list.push(s);
		else byDay.set(d, [s]);
		const w = weekStart(s.startedAt);
		perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
	}
	for (const list of byDay.values()) list.sort((a, b) => a.startedAt - b.startedAt);
	const planned = new Set(o.plannedDays ?? []);
	const grid = monthGrid(start);
	let sessions = 0;
	let records = 0;
	let weeksMet = 0;
	let weeksTotal = 0;
	const thisWeek = weekStart(o.now);
	const weeks = grid.map((row) => {
		// the running week counts once its goal is reached: until then it is not a missed week
		const met = (perWeek.get(row[0]) ?? 0) >= o.goal;
		if (row[0] <= today && (met || row[0] !== thisWeek)) {
			weeksTotal++;
			if (met) weeksMet++;
		}
		return row.map((at, i): CalendarDay => {
			const list = byDay.get(at) ?? [];
			const inMonth = new Date(at).getMonth() === month;
			if (inMonth) {
				sessions += list.length;
				records += list.reduce((n, s) => n + s.records, 0);
			}
			const future = at > today;
			const isPlanned = future && planned.has(i);
			return {
				at,
				day: new Date(at).getDate(),
				inMonth,
				today: at === today,
				future,
				planned: isPlanned,
				sessions: list,
				state: list.some((s) => s.records > 0) ? 'record' : list.length > 0 ? 'done' : 'none',
				label: dayLabel(at, list, isPlanned)
			};
		});
	});
	const parts = [
		`${sessions}${NBSP}${plural(sessions, 'séance', 'séances')}`,
		`${records}${NBSP}${plural(records, 'record', 'records')}`
	];
	if (weeksTotal > 0)
		parts.push(
			`${weeksMet}/${weeksTotal}${NBSP}${plural(weeksTotal, 'semaine', 'semaines')} au rythme`
		);
	const text = parts.join(' · ');
	return {
		start,
		title: fmtMonth(start),
		weeks,
		summary: { sessions, records, weeksMet, weeksTotal, text }
	};
}
