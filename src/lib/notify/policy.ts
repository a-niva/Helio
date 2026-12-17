/* Pure policy and texts of the notifications (L8). Shared by the page and the service worker:
   no DOM, no Dexie, no coach import, so that the worker stays small. */
import { fmt, NOTIFY_STR } from '../ui/strings.fr';
import type { ReminderPlan, ShownReminder } from '../domain/ext-l8';

const NBSP = ' ';
const DAY_MS = 86_400_000;

export const DEFAULT_HOUR = 18.5;
export const TITLE_MAX = 40;
export const BODY_MAX = 80;
/** Window around the usual hour, in minutes. */
export const WINDOW_BEFORE_MIN = 30;
export const WINDOW_AFTER_MIN = 120;
export const NIGHT_START_MIN = 22 * 60;
export const NIGHT_END_MIN = 7 * 60;
export const MAX_IGNORED = 3;
export const MAX_ABSENCE_DAYS = 10;
/** Sessions needed before the usual hour counts as learned. */
export const LEARNED_MIN_SESSIONS = 3;

export type ReminderReason =
	| 'ok'
	| 'paused'
	| 'streak'
	| 'absence'
	| 'not_planned'
	| 'session_today'
	| 'already_shown'
	| 'night'
	| 'too_early'
	| 'too_late';

export interface ReminderInput {
	now: number;
	/** Usual hour (18.5 = 18 h 30), null until learned. */
	typicalHour: number | null;
	plannedToday: boolean;
	sessionToday: boolean;
	/** Local day of the last reminder shown, YYYY-MM-DD. */
	lastShownDay: string | null;
	ignoredStreak: number;
	/** Declared absence. */
	paused: boolean;
	daysSinceLastSession: number | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local day of a timestamp, YYYY-MM-DD. */
export function dayKey(at: number): string {
	const d = new Date(at);
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function minutesOfDay(at: number): number {
	const d = new Date(at);
	return d.getHours() * 60 + d.getMinutes();
}

export function reminderDecision(i: ReminderInput): { show: boolean; reason: ReminderReason } {
	const no = (reason: ReminderReason) => ({ show: false, reason });
	if (i.paused) return no('paused');
	if (i.ignoredStreak >= MAX_IGNORED) return no('streak');
	if (i.daysSinceLastSession !== null && i.daysSinceLastSession > MAX_ABSENCE_DAYS)
		return no('absence');
	if (!i.plannedToday) return no('not_planned');
	if (i.sessionToday) return no('session_today');
	if (i.lastShownDay === dayKey(i.now)) return no('already_shown');
	const m = minutesOfDay(i.now);
	if (m < NIGHT_END_MIN || m >= NIGHT_START_MIN) return no('night');
	const usual = Math.round((i.typicalHour ?? DEFAULT_HOUR) * 60);
	if (m < usual - WINDOW_BEFORE_MIN) return no('too_early');
	if (m > usual + WINDOW_AFTER_MIN) return no('too_late');
	return { show: true, reason: 'ok' };
}

/**
 * Reminders shown in a row without a session on the same day, counted from the latest one.
 * A session after the last reminder starts a new count.
 */
export function ignoredStreak(
	shown: readonly { day: string }[],
	sessionDays: readonly string[]
): number {
	if (!shown.length) return 0;
	const sessions = new Set(sessionDays);
	const days = [...new Set(shown.map((s) => s.day))].sort();
	if (sessionDays.some((d) => d > days[days.length - 1])) return 0;
	let n = 0;
	for (let i = days.length - 1; i >= 0 && !sessions.has(days[i]); i--) n++;
	return n;
}

/** Median local start time of the sessions, in hours (18.5 = 18 h 30), or null. */
export function usualHour(starts: readonly number[]): number | null {
	if (starts.length < LEARNED_MIN_SESSIONS) return null;
	const mins = starts.map(minutesOfDay).sort((a, b) => a - b);
	const mid = mins.length >> 1;
	const med = mins.length % 2 ? mins[mid] : (mins[mid - 1] + mins[mid]) / 2;
	return (Math.round(med / 5) * 5) / 60;
}

/** "18 h 30", "7 h". */
export function hourLabel(hour: number): string {
	const total = Math.round((hour * 60) / 5) * 5;
	const h = Math.floor(total / 60) % 24;
	const m = total % 60;
	return m === 0 ? `${h}${NBSP}h` : `${h}${NBSP}h${NBSP}${pad(m)}`;
}

function clip(text: string, max: number): string {
	return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

export interface NotifText {
	title: string;
	body: string;
}

export interface ReminderView {
	name: string;
	durationMin: number;
	/** The line already computed for Aujourd’hui, e.g. "Plus lourd : Squat gobelet, +2 kg". */
	change: string | null;
	deload: boolean;
}

export function reminderText(v: ReminderView): NotifText {
	const suffix = ` · ${v.durationMin}${NBSP}min`;
	const title = clip(v.name, TITLE_MAX - suffix.length) + suffix;
	const body = v.deload
		? NOTIFY_STR.reminder.deload
		: v.change
			? clip(v.change.replace(/[.\s]+$/, '') + '.', BODY_MAX)
			: NOTIFY_STR.reminder.ready;
	return { title, body };
}

export interface RestView {
	set: number;
	total: number;
	exercise: string;
	value: string;
}

/** N1: the rest is over. The value is kept whole, the exercise name gives way. */
export function restText(v: RestView): NotifText {
	const fixed = fmt(NOTIFY_STR.rest.body, {
		set: v.set,
		total: v.total,
		exercise: '',
		value: v.value
	});
	const room = Math.max(8, BODY_MAX - fixed.length);
	return {
		title: NOTIFY_STR.rest.title,
		body: fmt(NOTIFY_STR.rest.body, {
			set: v.set,
			total: v.total,
			exercise: clip(v.exercise, room),
			value: v.value
		})
	};
}

/** N2: the session was left in the background. */
export function pausedText(name: string): NotifText {
	const fixed = fmt(NOTIFY_STR.paused.body, { name: '' });
	return {
		title: NOTIFY_STR.paused.title,
		body: fmt(NOTIFY_STR.paused.body, { name: clip(name, BODY_MAX - fixed.length) })
	};
}

export function reminderSub(o: {
	hour: number;
	learned: boolean;
	paused: boolean;
	supported: boolean;
}): string {
	const S = NOTIFY_STR.settings;
	if (!o.supported) return S.remindersUnavailable;
	if (o.paused) return S.remindersPaused;
	return fmt(o.learned ? S.remindersLearned : S.remindersDefault, { hour: hourLabel(o.hour) });
}

function daysBetween(from: string, to: string): number {
	return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * Decision taken by the service worker from the plan written by the page and the reminders it
 * showed itself. Reminders shown after the plan was written add to the ignored streak.
 */
export function planDecision(
	plan: ReminderPlan | null,
	shown: readonly ShownReminder[],
	now: number
): { show: false } | { show: true; title: string; body: string } {
	if (!plan || !plan.enabled) return { show: false };
	const today = dayKey(now);
	const entry = plan.days.find((d) => d.day === today);
	const since = shown.filter((s) => s.at > plan.writtenAt).length;
	const lastShownDay = shown.reduce<string | null>(
		(acc, s) => (acc === null || s.day > acc ? s.day : acc),
		null
	);
	const d = reminderDecision({
		now,
		typicalHour: entry ? entry.minutes / 60 : null,
		plannedToday: !!entry,
		sessionToday: plan.lastSessionDay === today,
		lastShownDay,
		ignoredStreak: plan.ignoredStreak + since,
		paused: plan.paused,
		daysSinceLastSession: plan.lastSessionDay ? daysBetween(plan.lastSessionDay, today) : null
	});
	return d.show && entry ? { show: true, title: entry.title, body: entry.body } : { show: false };
}
