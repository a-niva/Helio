import { EXERCISES, exerciseById } from '$lib/catalog';
import { coachEngine, createEnv } from '$lib/coach';
import { MUSCLE_LABEL } from '$lib/coach/zones';
import { currentSession } from '$lib/db';
import type {
	CoachContext,
	Equipment,
	ExerciseBlock,
	HelioEvent,
	Muscle,
	NewEvent,
	PlannedSet,
	Profile,
	Readiness,
	SessionPlan,
	Settings,
	Suggestion
} from '$lib/domain';
import { MUSCLES } from '$lib/domain';
import type { WeekDay } from '$lib/domain/ext-l11';
import { formatLoad } from '$lib/session/format';
import { preferredDays } from '$lib/settings/change';
import { fmt, STR } from '$lib/ui/strings.fr';
import { formatNumber } from '$lib/ui/format';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
export const WEEK_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const MONTHS = [
	'janv.',
	'févr.',
	'mars',
	'avr.',
	'mai',
	'juin',
	'juil.',
	'août',
	'sept.',
	'oct.',
	'nov.',
	'déc.'
];

/** Changes made on Préparer before starting (blocks are referred to by `blockId`). */
export interface PlanEdits {
	/** Display order of the kept blocks; unknown ids are ignored, missing ones keep their rank. */
	order?: string[];
	/** Blocks taken out of the session (shown struck through, with « Remettre »). */
	removed?: string[];
}

export interface TodayInput {
	now: number;
	events: readonly HelioEvent[];
	equipment: Equipment;
	settings: Settings;
	profile: Profile;
	readiness: Readiness | null;
	/** Minutes available; defaults to the profile's session duration. */
	availableMin?: number;
	edits?: PlanEdits;
	/** « M'entraîner quand même » on a rest day. */
	trainAnyway?: boolean;
}

export interface TodayRow {
	blockId: string;
	exerciseId: string;
	name: string;
	/** "4 × 10–15", "3 × 45 s", with a tempo note when the coach set one. */
	scheme: string;
	/** Always with its unit: "24 kg", "× 15", "45 s". */
	value: string;
	muscle: string;
	muscleIndex: number;
	/** Value proposed by the coach (shown in --coach with ◆). */
	coach: boolean;
	suggestionId: string | null;
	removed: boolean;
}

export interface WeekCell {
	day: WeekDay;
	letter: string;
	done: boolean;
	today: boolean;
	planned: boolean;
}

export interface Check {
	kind: 'ok' | 'caution';
	text: string;
}

export type TodayState =
	| { kind: 'plan' }
	| { kind: 'interrupted'; sessionId: string; label: string; sub: string | null }
	| { kind: 'rest'; text: string };

/** Why a lighter week is proposed: end of cycle, rising fatigue, or unknown. */
export interface DeloadProposal {
	weekStart: number;
	cause: 'cycle' | 'fatigue' | 'unknown';
	weeks: number;
}

export function deloadCause(d: {
	signal: 'drop' | 'overload' | null;
	weeksSince: number;
	threshold: number;
}): DeloadProposal['cause'] {
	if (d.signal !== null) return 'fatigue';
	return d.weeksSince >= d.threshold ? 'cycle' : 'unknown';
}

export function deloadText(p: DeloadProposal): string {
	if (p.cause === 'cycle')
		return `Après ${p.weeks}\u00a0semaines, on allège\u00a0: moins de séries, effort plus doux.`;
	if (p.cause === 'fatigue')
		return 'Fatigue en hausse\u00a0: on allège cette semaine, moins de séries, effort plus doux.';
	return 'Semaine plus légère proposée\u00a0: moins de séries, effort plus doux.';
}

export interface TodayView {
	state: TodayState;
	dateLabel: string;
	week: WeekCell[];
	weekDone: number;
	weekTarget: number;
	/** Plan as it will be started (edits applied, removed blocks out). */
	plan: SessionPlan;
	/** Suggestions referred to by the kept blocks. */
	suggestions: Suggestion[];
	/** Every block of the coach's plan, in display order, removed ones flagged. */
	rows: TodayRow[];
	checks: Check[];
	recovery: { levels: Record<Muscle, 0 | 1 | 2>; sentence: string };
	note: { text: string; suggestionId: string } | null;
	/** A deload the user has to accept or refuse (setting « Proposés »). */
	deloadProposal: DeloadProposal | null;
	/** A deload the app must record by itself (setting « Automatiques »). */
	deloadAuto: { weekStart: number } | null;
}

export function coachContext(
	i: Pick<TodayInput, 'now' | 'events' | 'equipment' | 'settings'>
): CoachContext {
	return {
		now: i.now,
		events: i.events,
		catalog: EXERCISES,
		equipment: i.equipment,
		settings: i.settings
	};
}

/** Monday = 0 … Sunday = 6, in local time. */
export function weekDayOf(at: number): WeekDay {
	return ((new Date(at).getDay() + 6) % 7) as WeekDay;
}

function localDayStart(at: number): number {
	const d = new Date(at);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}

function localWeekStart(at: number): number {
	return localDayStart(at) - weekDayOf(at) * DAY_MS;
}

export function dateLabel(at: number): string {
	const d = new Date(at);
	const day = DAY_NAMES[weekDayOf(at)];
	return `${day[0].toUpperCase()}${day.slice(1, 3)}. ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "ce soir", "demain", "jeudi" — when a muscle will be ready again. */
export function readyWhen(now: number, at: number): string {
	const days = Math.round((localDayStart(at) - localDayStart(now)) / DAY_MS);
	if (days <= 0) return new Date(at).getHours() >= 17 ? 'ce soir' : 'dans la journée';
	if (days === 1) return 'demain';
	return DAY_NAMES[weekDayOf(at)];
}

/** Days with an ended session this week, today, and the preferred days. */
export function weekCells(
	events: readonly HelioEvent[],
	now: number,
	days: readonly WeekDay[] | null
): WeekCell[] {
	const start = localWeekStart(now);
	const done = new Set<number>();
	const started = new Map<string, number>();
	for (const e of events) {
		if (e.type === 'SessionStarted') started.set(e.payload.sessionId, e.at);
		if (e.type === 'SessionEnded') {
			const at = started.get(e.payload.sessionId) ?? e.at;
			if (at >= start && at < start + 7 * DAY_MS) done.add(weekDayOf(at));
		}
	}
	const today = weekDayOf(now);
	return WEEK_LETTERS.map((letter, i) => ({
		day: i as WeekDay,
		letter,
		done: done.has(i),
		today: i === today,
		planned: days?.includes(i as WeekDay) ?? false
	}));
}

function firstSet(b: ExerciseBlock): PlannedSet | undefined {
	return b.sets[0];
}

/** "24 kg", "× 15", "45 s". */
export function blockValue(b: ExerciseBlock, equipment: Equipment): string {
	const s = firstSet(b);
	if (!s) return '';
	if (s.mode === 'isometric') return `${formatNumber(s.holdS ?? 0)}\u00a0s`;
	if (s.load.kind === 'none') return `×\u00a0${s.plannedReps ?? s.repsMax ?? 0}`;
	return formatLoad(s.load, equipment).replace(/ kg$/, '\u00a0kg');
}

/** "4 × 10–15", "3 × 45 s", "3 × 10–12 · descente 3 s". */
export function blockScheme(b: ExerciseBlock): string {
	const s = firstSet(b);
	if (!s) return '';
	const n = b.sets.length;
	let core: string;
	if (s.mode === 'isometric') core = `${n} × ${formatNumber(s.holdS ?? 0)}\u00a0s`;
	else if (s.repsMin !== null && s.repsMax !== null)
		core = `${n} × ${s.repsMin === s.repsMax ? s.repsMin : `${s.repsMin}–${s.repsMax}`}`;
	else core = `${n} × ${s.plannedReps ?? '?'}`;
	const notes: string[] = [];
	if (s.tempo.eccentricS > 0) notes.push(`descente ${s.tempo.eccentricS}\u00a0s`);
	if (s.tempo.pauseS > 0) notes.push(`pause ${s.tempo.pauseS}\u00a0s`);
	return notes.length ? `${core} · ${notes.join(' · ')}` : core;
}

function rowOf(b: ExerciseBlock, equipment: Equipment, removed: boolean): TodayRow {
	const ex = exerciseById(b.exerciseId);
	const m: Muscle = ex?.primary[0] ?? 'core';
	const s = firstSet(b);
	return {
		blockId: b.blockId,
		exerciseId: b.exerciseId,
		name: ex?.name ?? 'Exercice retiré',
		scheme: blockScheme(b),
		value: blockValue(b, equipment),
		muscle: MUSCLE_LABEL[m],
		muscleIndex: MUSCLES.indexOf(m) + 1,
		coach: !!s && s.source === 'coach' && s.suggestionId !== null,
		suggestionId: s?.suggestionId ?? null,
		removed
	};
}

function blockCost(b: ExerciseBlock): number {
	const s = firstSet(b);
	const setS = s?.mode === 'isometric' ? (s.holdS ?? 30) + 5 : (s?.plannedReps ?? 10) * 3 + 10;
	return 45 + b.sets.length * setS + Math.max(0, b.sets.length - 1) * b.restS;
}

/** Applies the Préparer edits; the duration is scaled by the share of kept work. */
export function applyEdits(
	plan: SessionPlan,
	edits: PlanEdits = {}
): { plan: SessionPlan; ordered: ExerciseBlock[] } {
	const removed = new Set(edits.removed ?? []);
	const rank = new Map((edits.order ?? []).map((id, i) => [id, i]));
	const ordered = plan.blocks
		.map((b, i) => ({ b, i }))
		.sort((x, y) => (rank.get(x.b.blockId) ?? x.i) - (rank.get(y.b.blockId) ?? y.i) || x.i - y.i)
		.map((x) => x.b);
	const kept = ordered
		.filter((b) => !removed.has(b.blockId))
		.map((b) => (b.supersetWith && removed.has(b.supersetWith) ? { ...b, supersetWith: null } : b));
	const all = plan.blocks.reduce((a, b) => a + blockCost(b), 0);
	const share = all > 0 ? kept.reduce((a, b) => a + blockCost(b), 0) / all : 1;
	return {
		plan: {
			...plan,
			blocks: kept,
			estimatedMin: Math.max(kept.length ? 5 : 0, Math.round(plan.estimatedMin * share))
		},
		ordered
	};
}

export function parseChecks(checks: readonly string[]): Check[] {
	return checks.map((c) =>
		c.startsWith('!')
			? { kind: 'caution' as const, text: c.replace(/^!\s*/, '') }
			: { kind: 'ok' as const, text: c.replace(/^✓\s*/, '') }
	);
}

/** The coach note shown under the list: a capped load or a ladder rung first. */
export function pickNote(
	suggestions: readonly Suggestion[]
): { text: string; suggestionId: string } | null {
	const s =
		suggestions.find((x) => x.reasonKey.includes('capped')) ??
		suggestions.find((x) => x.rung !== null && x.rung !== 'reps') ??
		suggestions.find((x) => x.field === 'load' && x.previous !== null && x.previous !== x.value) ??
		null;
	return s ? { text: s.reason, suggestionId: s.id } : null;
}

function interruptedState(events: readonly HelioEvent[]): TodayState | null {
	const cur = currentSession(events);
	if (!cur || cur.status !== 'running') return null;
	const pos = cur.position;
	if (!pos) return { kind: 'interrupted', sessionId: cur.sessionId, label: 'Reprendre la séance', sub: null };
	const block = cur.blocks[pos.blockIndex].block;
	return {
		kind: 'interrupted',
		sessionId: cur.sessionId,
		label: 'Reprendre la séance',
		sub: fmt(STR['L-25'], {
			exercise: exerciseById(block.exerciseId)?.name ?? 'Exercice retiré',
			set: pos.setIndex + 1,
			total: block.sets.length
		})
	};
}

function nextPlannedDay(now: number, days: readonly WeekDay[]): string {
	const today = weekDayOf(now);
	for (let k = 1; k <= 7; k++) {
		const d = ((today + k) % 7) as WeekDay;
		if (days.includes(d)) return k === 1 ? 'demain' : DAY_NAMES[d];
	}
	return 'bientôt';
}

/** Everything S02 (and S03 through the edits) shows. Pure: same input, same view. */
export function buildToday(i: TodayInput): TodayView {
	const ctx = coachContext(i);
	const env = createEnv(ctx);
	const detail = coachEngine.planSessionDetailed(ctx, {
		availableMin: i.availableMin ?? i.profile.sessionMinutes,
		readiness: i.readiness
	});
	const { plan, ordered } = applyEdits(detail.plan, i.edits);
	const removed = new Set(i.edits?.removed ?? []);
	const keptSug = new Set(
		plan.blocks.flatMap((b) => b.sets.map((s) => s.suggestionId)).filter(Boolean)
	);
	const keptEx = new Set(plan.blocks.map((b) => b.exerciseId));
	const suggestions = detail.suggestions.filter(
		(s) => keptSug.has(s.id) || (s.exerciseId !== null && keptEx.has(s.exerciseId))
	);

	// Recovery: the most loaded muscle that is not ready yet.
	const levels = env.recovery();
	const fatigue = env.fatigue();
	const tired = MUSCLES.filter((m) => levels[m] > 0).sort((a, b) => fatigue[b] - fatigue[a])[0];
	let sentence = 'Tous tes muscles sont récupérés.';
	if (tired) {
		const lvl = env.models().fatigue.level(i.now / HOUR_MS, tired);
		sentence = fmt(STR['L-23'], {
			muscle: MUSCLE_LABEL[tired],
			day: readyWhen(i.now, lvl.readyAtHours * HOUR_MS)
		});
	}

	// Deload: proposed (needs a decision) or automatic (recorded by the app).
	const dl = env.deload();
	const decided = i.events.some(
		(e) => e.type === 'DeloadDecision' && e.payload.weekStart === dl.weekStart
	);
	const pending = dl.due && !dl.active && !decided;
	const mode = i.settings.coach.deloads;

	const days = preferredDays(i.events);
	const week = weekCells(i.events, i.now, days);
	const doneToday = week[weekDayOf(i.now)].done;
	let state: TodayState = interruptedState(i.events) ?? { kind: 'plan' };
	if (
		state.kind === 'plan' &&
		!i.trainAnyway &&
		days &&
		days.length &&
		!days.includes(weekDayOf(i.now)) &&
		!doneToday
	)
		state = { kind: 'rest', text: fmt(STR['L-24'].text, { day: nextPlannedDay(i.now, days) }) };

	return {
		state,
		dateLabel: dateLabel(i.now),
		week,
		weekDone: week.filter((c) => c.done).length,
		// Same goal as the rhythm (L14): the Engagement setting, the profile as a fallback.
		weekTarget: i.settings.engagement?.weeklyGoal ?? i.profile.sessionsPerWeek,
		plan,
		suggestions,
		rows: ordered.map((b) => rowOf(b, i.equipment, removed.has(b.blockId))),
		checks: parseChecks(plan.checks),
		recovery: { levels, sentence },
		note: pickNote(suggestions),
		deloadProposal:
			pending && mode === 'proposed'
				? { weekStart: dl.weekStart, cause: deloadCause(dl), weeks: dl.weeksSince }
				: null,
		deloadAuto: pending && mode === 'auto' ? { weekStart: dl.weekStart } : null
	};
}

/** Events to append right before `startSession`: the suggestions the user saw on S02 / S03. */
export function startEvents(view: TodayView): NewEvent[] {
	return view.suggestions.map(
		(suggestion) => ({ type: 'SuggestionShown', payload: { suggestion } }) as NewEvent
	);
}

export function deloadEvent(weekStart: number, decision: 'accepted' | 'refused'): NewEvent {
	return { type: 'DeloadDecision', payload: { weekStart, decision } };
}
