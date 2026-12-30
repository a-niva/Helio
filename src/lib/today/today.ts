import { EXERCISES, exerciseById } from '$lib/catalog';
import { coachEngine, createEnv } from '$lib/coach';
import { MUSCLE_LABEL } from '$lib/coach/zones';
import {
	countsAsSession,
	currentSession,
	effectiveSets,
	isShortSession,
	sessionTallies
} from '$lib/db';
import { isOpenBlock } from '$lib/session/blocks';
import type {
	CoachContext,
	Equipment,
	ExerciseBlock,
	HelioEvent,
	Load,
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
import type { PlanDetail } from '$lib/domain/ext-l5';
import type { WeekDay } from '$lib/domain/ext-l11';
import { formatLoad } from '$lib/session/format';
import { preferredDays } from '$lib/settings/change';
import { swapRows } from '$lib/coach-view/swap';
import { planDiffText, recentFreeSession, withoutSession } from './adjustment';
import { fmt, STR } from '$lib/ui/strings.fr';
import { fmtKg, fmtRange, fmtScheme, formatNumber } from '$lib/ui/format';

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
	/** « Proposer une autre séance »: exercises already proposed, steered away from. */
	avoid?: string[];
	/** Swipe to swap: block id -> how many times swapped (n-th alternative, cycling). */
	replaced?: Record<string, number>;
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
	/** "4 séries · 10–15", "3 séries · 45 s", with a tempo note when the coach set one. */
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
	/** Some work that day, too little to count as a session. */
	short: boolean;
}

export interface Check {
	kind: 'ok' | 'caution';
	text: string;
}

export type TodayState =
	| { kind: 'plan' }
	| {
			kind: 'interrupted';
			sessionId: string;
			/** Name of the running session (« Séance libre » for a free one), not today's proposal. */
			name: string;
			label: string;
			sub: string | null;
	  }
	| {
			kind: 'rest';
			text: string;
			/** "ven.", "demain" */
			nextDay: string;
			/** A planned day of this week is still open: today can take it. */
			catchUp: boolean;
	  }
	| {
			/** A counted session already happened today: nothing is left to start. */
			kind: 'done';
			sessionId: string;
			name: string;
			sets: number;
			minutes: number;
			/** "jeudi", "demain" */
			nextDay: string;
	  };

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
	/** The most notable change versus the last performance (coach zone of the card). */
	change: MainChange | null;
	/** What a recent free session changed in this proposal. */
	adjustment: string | null;
	/** « Jambes encore fatiguées », only when a muscle group is still tired. */
	tiredLine: string | null;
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

/** Days with a counted session this week, short ones, today, and the preferred days. */
export function weekCells(
	events: readonly HelioEvent[],
	now: number,
	days: readonly WeekDay[] | null
): WeekCell[] {
	const start = localWeekStart(now);
	const done = new Set<number>();
	const short = new Set<number>();
	for (const t of sessionTallies(events)) {
		if (t.status !== 'ended' || t.startedAt < start || t.startedAt >= start + 7 * DAY_MS) continue;
		if (countsAsSession(t)) done.add(weekDayOf(t.startedAt));
		else if (isShortSession(t)) short.add(weekDayOf(t.startedAt));
	}
	const today = weekDayOf(now);
	return WEEK_LETTERS.map((letter, i) => ({
		day: i as WeekDay,
		letter,
		done: done.has(i),
		short: short.has(i) && !done.has(i),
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
	// The scheme already gives the duration of a loaded hold.
	if (s.mode === 'isometric' && s.load.kind === 'none')
		return `${formatNumber(s.holdS ?? 0)}\u00a0s`;
	if (s.load.kind === 'none') return `×\u00a0${s.plannedReps ?? s.repsMax ?? 0}`;
	return formatLoad(s.load, equipment);
}

/** "4 séries · 10–15", "3 séries · 45 s", "3 séries · 10–12 · descente 3 s". */
export function blockScheme(b: ExerciseBlock): string {
	const s = firstSet(b);
	if (!s) return '';
	const n = b.sets.length;
	let values: string;
	if (s.mode === 'isometric') values = `${formatNumber(s.holdS ?? 0)}\u00a0s`;
	else if (s.repsMin !== null && s.repsMax !== null) values = fmtRange(s.repsMin, s.repsMax);
	else values = `${s.plannedReps ?? '?'}`;
	const core = fmtScheme(n, values);
	const notes: string[] = [];
	if (s.tempo.eccentricS > 0) notes.push(`descente ${s.tempo.eccentricS}\u00a0s`);
	if (s.tempo.pauseS > 0) notes.push(`pause ${s.tempo.pauseS}\u00a0s`);
	return notes.length ? `${core} · ${notes.join(' · ')}` : core;
}

/** Read-only rows of any plan (preview of a coming session). */
export function previewRows(plan: SessionPlan, equipment: Equipment): TodayRow[] {
	return plan.blocks.map((b) => rowOf(b, equipment, false));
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

/** One exercise, as last performed and as proposed today (null = unknown or not applicable). */
export interface ChangeInput {
	name: string;
	prevKg: number | null;
	nextKg: number | null;
	prevReps: number | null;
	nextReps: number | null;
}

export interface MainChange {
	kind: 'load' | 'reps';
	exerciseName: string;
	/** "Plus lourd : Squat gobelet, +2 kg" */
	text: string;
	/** The sentence without its delta ("Plus lourd : Squat gobelet"), shown beside the badge. */
	lead: string;
	/** The delta alone ("+2 kg", "+2 reps"), shown in a CoachBadge. */
	badge: string;
}

function loadKg(l: Load): number | null {
	if (l.kind === 'implement') return l.kg;
	if (l.kind === 'barbell') return l.totalKg;
	if (l.kind === 'added') return l.kg;
	return null;
}

/** Largest relative load increase, else the largest rep increase, else null. */
export function mainChange(items: readonly ChangeInput[]): MainChange | null {
	let load: { it: ChangeInput; rel: number; diff: number } | null = null;
	let reps: { it: ChangeInput; rel: number; diff: number } | null = null;
	for (const it of items) {
		if (it.prevKg !== null && it.nextKg !== null && it.prevKg > 0 && it.nextKg > it.prevKg) {
			const rel = (it.nextKg - it.prevKg) / it.prevKg;
			if (!load || rel > load.rel) load = { it, rel, diff: it.nextKg - it.prevKg };
		}
		if (
			it.prevReps !== null &&
			it.nextReps !== null &&
			it.prevReps > 0 &&
			it.nextReps > it.prevReps
		) {
			const rel = (it.nextReps - it.prevReps) / it.prevReps;
			if (!reps || rel > reps.rel) reps = { it, rel, diff: it.nextReps - it.prevReps };
		}
	}
	if (load)
		return {
			kind: 'load',
			exerciseName: load.it.name,
			text: `Plus lourd\u00a0: ${load.it.name}, +${fmtKg(load.diff)}`,
			lead: `Plus lourd\u00a0: ${load.it.name}`,
			badge: `+${fmtKg(load.diff)}`
		};
	if (reps)
		return {
			kind: 'reps',
			exerciseName: reps.it.name,
			text: `Plus de reps\u00a0: ${reps.it.name}, +${reps.diff}\u00a0${reps.diff > 1 ? 'reps' : 'rep'}`,
			lead: `Plus de reps\u00a0: ${reps.it.name}`,
			badge: `+${reps.diff}\u00a0${reps.diff > 1 ? 'reps' : 'rep'}`
		};
	return null;
}

/** Compares each block's first planned set with the first set of the exercise's latest session. */
export function changeInputs(plan: SessionPlan, events: readonly HelioEvent[]): ChangeInput[] {
	const sets = effectiveSets(events);
	return plan.blocks.map((b) => {
		const mine = sets.filter((s) => s.exerciseId === b.exerciseId);
		const lastSession = mine.length ? mine[mine.length - 1].sessionId : null;
		const prev = mine.find((s) => s.sessionId === lastSession && s.setIndex === 0) ?? null;
		const next = b.sets[0];
		return {
			name: exerciseById(b.exerciseId)?.name ?? 'Exercice retiré',
			prevKg: prev ? loadKg(prev.result.load) : null,
			nextKg: next ? loadKg(next.load) : null,
			prevReps: prev?.result.reps ?? null,
			nextReps: next?.plannedReps ?? null
		};
	});
}

const LEGS: readonly Muscle[] = ['quads', 'glutes_hams'];
const UPPER: readonly Muscle[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps'];

/** A short line when a muscle group is still fatigued (level 2), else null. */
export function tiredLine(
	levels: Record<Muscle, 0 | 1 | 2>,
	fatigue: Record<Muscle, number>
): string | null {
	const worst = MUSCLES.filter((m) => levels[m] === 2).sort((a, b) => fatigue[b] - fatigue[a])[0];
	if (!worst) return null;
	if (LEGS.includes(worst)) return 'Jambes encore fatiguées';
	if (UPPER.includes(worst)) return 'Haut du corps encore fatigué';
	return 'Abdos encore fatigués';
}

function interruptedState(events: readonly HelioEvent[]): TodayState | null {
	const cur = currentSession(events);
	// a free session with nothing done yet leaves no trace
	if (!cur || cur.status !== 'running' || (cur.free && cur.sets.length === 0)) return null;
	const pos = cur.position;
	if (!pos)
		return {
			kind: 'interrupted',
			sessionId: cur.sessionId,
			name: cur.plan.name,
			label: 'Reprendre la séance',
			// A free session waiting for its next exercise asks « Exercice suivant ? » (L-33).
			sub: cur.free ? STR['L-33'] : null
		};
	const block = cur.blocks[pos.blockIndex].block;
	return {
		kind: 'interrupted',
		sessionId: cur.sessionId,
		name: cur.plan.name,
		label: 'Reprendre la séance',
		sub: isOpenBlock(block.blockId)
			? `${exerciseById(block.exerciseId)?.name ?? 'Exercice retiré'} · série ${cur.sets.filter((s) => s.exerciseId === block.exerciseId).length + 1}`
			: fmt(STR['L-25'], {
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

/** First weekday of this week on which the plan already existed (0 for an older plan). */
function firstPlanDay(events: readonly HelioEvent[], now: number): number {
	const first = events.find((e) => e.type === 'ProfileSet');
	if (!first) return 7;
	return first.at < localWeekStart(now) ? 0 : weekDayOf(first.at);
}

/** The latest counted session of today, as the card that replaces « Démarrer ». */
function doneState(i: TodayInput, days: readonly WeekDay[] | null): TodayState | null {
	const from = localDayStart(i.now);
	const t = sessionTallies(i.events)
		.filter((x) => x.status === 'ended' && x.startedAt >= from && countsAsSession(x))
		.at(-1);
	if (!t || t.endedAt === null) return null;
	return {
		kind: 'done',
		sessionId: t.sessionId,
		name: t.name,
		sets: t.sets,
		minutes: Math.max(1, Math.round(t.activeMs / 60_000)),
		nextDay: days?.length ? nextPlannedDay(i.now, days) : 'bientôt'
	};
}

/** Swipe swaps: each replaced block takes the n-th coach alternative not already in the session. */
export function applyReplacements(
	ctx: CoachContext,
	detail: PlanDetail,
	replaced: Record<string, number> | undefined,
	equipment: Equipment
): PlanDetail {
	if (!replaced || !Object.values(replaced).some((n) => n > 0)) return detail;
	const blocks = [...detail.plan.blocks];
	const suggestions = [...detail.suggestions];
	for (let k = 0; k < blocks.length; k++) {
		const n = replaced[blocks[k].blockId] ?? 0;
		if (n <= 0) continue;
		const others = new Set(blocks.filter((_, x) => x !== k).map((b) => b.exerciseId));
		const rows = swapRows(ctx, blocks[k].exerciseId, 'not_today', blocks[k].sets, equipment).filter(
			(r) => !others.has(r.exerciseId)
		);
		if (!rows.length) continue;
		const row = rows[(n - 1) % rows.length];
		blocks[k] = { ...blocks[k], exerciseId: row.exerciseId, sets: row.sets };
		suggestions.push(row.suggestion);
	}
	return { ...detail, plan: { ...detail.plan, blocks }, suggestions };
}

/** Everything S02 (and S03 through the edits) shows. Pure: same input, same view. */
export function buildToday(i: TodayInput): TodayView {
	const ctx = coachContext(i);
	const env = createEnv(ctx);
	const planned = coachEngine.planSessionDetailed(ctx, {
		availableMin: i.availableMin ?? i.profile.sessionMinutes,
		readiness: i.readiness,
		avoid: i.edits?.avoid
	});
	const detail = applyReplacements(ctx, planned, i.edits?.replaced, i.equipment);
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
	const weekTarget = i.settings.engagement?.weeklyGoal ?? i.profile.sessionsPerWeek;
	const weekDone = week.filter((c) => c.done).length;
	const today = weekDayOf(i.now);
	let state: TodayState = interruptedState(i.events) ?? { kind: 'plan' };
	const finished = state.kind === 'plan' && !i.trainAnyway ? doneState(i, days) : null;
	if (finished) state = finished;
	else if (
		state.kind === 'plan' &&
		!i.trainAnyway &&
		days &&
		days.length &&
		!days.includes(today)
	) {
		const day = nextPlannedDay(i.now, days);
		state = {
			kind: 'rest',
			text: fmt(STR['L-24'].text, { day }),
			nextDay: DAY_NAMES.includes(day) ? `${day.slice(0, 3)}.` : day,
			catchUp:
				weekDone < weekTarget &&
				week.some(
					(c) => c.planned && c.day < today && !c.done && c.day >= firstPlanDay(i.events, i.now)
				)
		};
	}

	const free = state.kind === 'interrupted' ? null : recentFreeSession(i.events, i.now);
	let adjustment: string | null = null;
	if (free) {
		const before = coachEngine.planSessionDetailed(
			coachContext({ ...i, events: withoutSession(i.events, free) }),
			{
				availableMin: i.availableMin ?? i.profile.sessionMinutes,
				readiness: i.readiness,
				avoid: i.edits?.avoid
			}
		);
		adjustment = planDiffText(before.plan, planned.plan);
	}

	return {
		state,
		dateLabel: dateLabel(i.now),
		week,
		weekDone,
		// Same goal as the rhythm (L14): the Engagement setting, the profile as a fallback.
		weekTarget,
		adjustment,
		plan,
		suggestions,
		rows: ordered.map((b) => rowOf(b, i.equipment, removed.has(b.blockId))),
		checks: parseChecks(plan.checks),
		recovery: { levels, sentence },
		note: pickNote(suggestions),
		change: mainChange(changeInputs(plan, i.events)),
		tiredLine: tiredLine(levels, fatigue),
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
