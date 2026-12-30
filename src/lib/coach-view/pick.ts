/* Free session (SEANCE-LIBRE.md): rows of the exercise picker (S27), each with the coach's
   starting values, so that a pick is one tap away from the set screen. Pure, no Svelte. */
import { coachEngine, createEnv } from '$lib/coach';
import { affinities } from '$lib/coach/estimators/habits';
import { preferencePriors, type Env } from '$lib/coach/env';
import { applyGuards } from '$lib/coach/decisions/guards';
import { seedFrom, targetFor } from '$lib/coach/decisions/progression';
import { suggestionOfTarget } from '$lib/coach/decisions/suggest';
import { MUSCLE_LABEL } from '$lib/coach/zones';
import { FAMILIES, familyOf } from '$lib/catalog/families';
import { effectiveSets } from '$lib/db/views/sets';
import { sessionState } from '$lib/db/views/session';
import type {
	CoachContext,
	Equipment,
	Exercise,
	Muscle,
	PlannedSet,
	Suggestion
} from '$lib/domain';
import type { FamilyId } from '$lib/domain/ext-prefs';
import { startValue } from './format';

export const PROPOSED_COUNT = 3;
export const RECENT_COUNT = 5;
/** Sets of a picked exercise when nothing better is known (spec §6.2). */
export const DEFAULT_PICK_SETS = 3;
const MIN_SETS = 2;
const MAX_SETS = 5;
/** Planner `avoid` weight for exercises already in the session (each occurrence halves the score). */
const AVOID_WEIGHT = 4;

export interface PickRow {
	exerciseId: string;
	name: string;
	/** Short coach reason (« Proposé » only), 6 words at most. */
	why: string | null;
	/** Starting value, single format (E08-03): `× 6`, `2 × 12 kg`, `45 s`. */
	value: string;
	sets: PlannedSet[];
	restS: number;
	suggestion: Suggestion;
	/** Sets already done in the current session. */
	doneSets: number;
	/** The exercise loads a zone under caution (« Prudence »). */
	caution: boolean;
}

export interface PickInput {
	ctx: CoachContext;
	equipment: Equipment;
	/** Running session, if any: its exercises and sets shape the proposals. */
	sessionId: string | null;
}

interface Base {
	env: Env;
	input: PickInput;
	done: Map<string, number>;
	/** Exercises of the running session, done or still to come (skipped ones excluded). */
	inSession: Set<string>;
}

function base(input: PickInput): Base {
	const env = createEnv(input.ctx);
	const done = new Map<string, number>();
	if (input.sessionId)
		for (const s of effectiveSets(input.ctx.events))
			if (s.sessionId === input.sessionId)
				done.set(s.exerciseId, (done.get(s.exerciseId) ?? 0) + 1);
	const inSession = new Set<string>(done.keys());
	const s = input.sessionId ? sessionState(input.ctx.events, input.sessionId) : null;
	for (const bs of s?.blocks ?? []) if (!bs.skipped) inSession.add(bs.block.exerciseId);
	return { env, input, done, inSession };
}

function setCountOf(env: Env, ex: Exercise): number {
	const last = env.j.exSessions(ex.id).at(-1);
	const n = last?.sets.length ?? DEFAULT_PICK_SETS;
	return Math.min(MAX_SETS, Math.max(MIN_SETS, n));
}

/** A done exercise close to `ex` (same main muscle, same family) to seed a cold start. */
function nearSeed(env: Env, ex: Exercise) {
	const fam = familyOf(ex);
	let best: Exercise | null = null;
	for (const o of env.port.all()) {
		if (o.id === ex.id || o.primary[0] !== ex.primary[0]) continue;
		if (env.j.exSessions(o.id).length === 0) continue;
		if (!best || (familyOf(o) === fam && familyOf(best) !== fam)) best = o;
	}
	return best ? seedFrom(env, best, 1) : null;
}

interface Planned {
	sets: PlannedSet[];
	suggestion: Suggestion | undefined;
	restS: number;
}

function rowOf(b: Base, ex: Exercise, why: string | null, planned?: Planned): PickRow {
	const { env, input } = b;
	const iso = ex.mode === 'isometric';
	let sets: PlannedSet[];
	let suggestion: Suggestion;
	const sessionId = input.sessionId ?? 'free';
	if (planned?.sets.length && planned.suggestion) {
		suggestion = planned.suggestion;
		sets = planned.sets.map((p, index) => ({
			...p,
			index,
			source: 'coach',
			suggestionId: suggestion.id
		}));
	} else {
		const own = env.j.exSessions(ex.id).length > 0;
		const t = applyGuards(env, targetFor(env, ex, null, own ? null : nearSeed(env, ex)));
		suggestion = suggestionOfTarget(t, sessionId);
		const count = setCountOf(env, ex);
		sets = Array.from({ length: count }, (_, k) => ({
			index: k,
			mode: ex.mode,
			load: t.load,
			repsMin: iso ? null : t.repsMin,
			repsMax: iso ? null : t.repsMax,
			plannedReps: iso
				? null
				: (t.repsBySet?.[Math.min(k, t.repsBySet.length - 1)] ?? t.plannedReps),
			holdS: iso ? t.holdS : null,
			tempo: t.tempo,
			rirTarget: t.rirTarget,
			source: 'coach',
			suggestionId: suggestion.id
		}));
	}
	const first = sets[0];
	return {
		exerciseId: ex.id,
		name: ex.name,
		why,
		value: startValue(
			first.load,
			iso ? null : first.plannedReps,
			iso ? first.holdS : null,
			input.equipment
		),
		sets,
		restS: planned?.restS ?? ex.defaultRestS,
		suggestion,
		doneSets: b.done.get(ex.id) ?? 0,
		caution: env.cautionFor(ex) !== null
	};
}

/** Starting values for one exercise, as the picker shows them (search, appui long, S13). */
export function pickRow(input: PickInput, exerciseId: string): PickRow | null {
	const b = base(input);
	const ex = b.env.port.byId(exerciseId);
	if (!ex || !b.env.port.feasible(ex)) return null;
	return rowOf(b, ex, null);
}

const READY: Partial<Record<Muscle, string>> = {
	back: 'prêt',
	shoulders: 'prêtes',
	quads: 'prêtes'
};

/** « Épaules prêtes », « Dos prêt », « Pectoraux prêts ». */
export function readyLabel(muscle: Muscle): string {
	return `${MUSCLE_LABEL[muscle]} ${READY[muscle] ?? 'prêts'}`;
}

/**
 * « Proposé » (spec §6.3): the planner's own ranking, exercises of the session pushed away, one
 * family per row. The planner already reads today's sets (fatigue), so its picks complement them.
 */
export function proposedRows(input: PickInput): PickRow[] {
	const b = base(input);
	const avoid = [...b.inSession].flatMap((id) => Array<string>(AVOID_WEIGHT).fill(id));
	const detail = coachEngine.planSessionDetailed(input.ctx, {
		availableMin: 60,
		readiness: null,
		avoid
	});
	const worked = new Set([...b.done.keys()].flatMap((id) => b.env.port.byId(id)?.primary ?? []));
	const families = new Set<FamilyId | undefined>();
	const rows: PickRow[] = [];
	for (const block of detail.plan.blocks) {
		if (rows.length >= PROPOSED_COUNT) break;
		const ex = b.env.port.byId(block.exerciseId);
		if (!ex || b.inSession.has(ex.id) || b.env.cautionFor(ex)) continue;
		const fam = familyOf(ex);
		if (families.has(fam)) continue;
		families.add(fam);
		const why =
			b.done.size === 0
				? readyLabel(ex.primary[0])
				: worked.has(ex.primary[0])
					? 'Continue ta séance'
					: 'Complète ta séance';
		const suggestion = detail.suggestions.find((s) => s.exerciseId === ex.id);
		rows.push(rowOf(b, ex, why, { sets: block.sets, suggestion, restS: block.restS }));
	}
	return rows;
}

/** « Récents »: the last distinct exercises done, still feasible, most recent first. */
export function recentRows(input: PickInput, exclude: readonly string[] = []): PickRow[] {
	const b = base(input);
	const seen = new Set<string>(exclude);
	const rows: PickRow[] = [];
	const sets = effectiveSets(input.ctx.events);
	for (let i = sets.length - 1; i >= 0 && rows.length < RECENT_COUNT; i--) {
		const id = sets[i].exerciseId;
		if (seen.has(id)) continue;
		seen.add(id);
		const ex = b.env.port.byId(id);
		if (!ex || !b.env.port.feasible(ex)) continue;
		rows.push(rowOf(b, ex, null));
	}
	return rows;
}

export interface FamilyChip {
	id: FamilyId;
	title: string;
	icon: string;
	/** Feasible exercises in the family. */
	count: number;
}

/** Family chips: liked families first, avoided ones last, then the catalog order. */
export function familyChips(input: PickInput): FamilyChip[] {
	const b = base(input);
	const prior = preferencePriors(b.env);
	const feasible = b.env.port.all().filter((ex) => b.env.port.feasible(ex));
	const chips = FAMILIES.map((f, order) => {
		const exs = feasible.filter((ex) => familyOf(ex) === f.id);
		const score = exs.length ? Math.max(...exs.map((ex) => prior.get(ex.id) ?? 0)) : 0;
		return { chip: { id: f.id, title: f.title, icon: f.icon, count: exs.length }, score, order };
	});
	chips.sort((x, y) => y.score - x.score || x.order - y.order);
	return chips.map((c) => c.chip);
}

/** Feasible exercises of one family, by affinity then name. */
export function familyRows(input: PickInput, family: FamilyId): PickRow[] {
	const b = base(input);
	const aff = affinities(b.env.j, preferencePriors(b.env));
	return b.env.port
		.all()
		.filter((ex) => familyOf(ex) === family && b.env.port.feasible(ex))
		.sort(
			(x, y) => (aff.get(y.id) ?? 0) - (aff.get(x.id) ?? 0) || x.name.localeCompare(y.name, 'fr')
		)
		.map((ex) => rowOf(b, ex, null));
}

/** Rows for a list of exercise ids (search results), in the given order. */
export function rowsFor(input: PickInput, ids: readonly string[]): PickRow[] {
	const b = base(input);
	const rows: PickRow[] = [];
	for (const id of ids) {
		const ex = b.env.port.byId(id);
		if (ex && b.env.port.feasible(ex)) rows.push(rowOf(b, ex, null));
	}
	return rows;
}
