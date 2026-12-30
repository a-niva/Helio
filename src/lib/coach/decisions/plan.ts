import type {
	Exercise,
	ExerciseBlock,
	Muscle,
	PlannedSet,
	Readiness,
	Suggestion
} from '../../domain';
import { MUSCLES } from '../../domain';
import type { PlanDetail } from '../../domain/ext-l5';
import { countsAsSession, sessionTallies } from '../../db/views/tally';
import { affinities, habits } from '../estimators/habits';
import { usefulRest } from '../estimators/rest';
import { type Env, isBodyweightEx, preferencePriors } from '../env';
import { MUSCLE_LABEL, ZONE_LABEL } from '../zones';
import { DAY_MS, clamp, hash, weekStartOf } from '../util';
import { applyGuards } from './guards';
import { type Item, isCompound, opposing, orderItems } from './order';
import { progressionSignals } from './signals';
import { makeSuggestion, suggestionOfTarget } from './suggest';
import { targetFor } from './progression';
import type { Target } from './types';
import {
	SLOT_FAVOUR_BONUS,
	SLOT_MUSCLES,
	SLOT_NAME,
	type SlotId,
	favours,
	nextSlots,
	shareOf,
	templateFor
} from './split';

const MIN_EFFECTIVE = { beginner: 6, intermediate: 9, advanced: 12 } as const;
const WEEKLY_CAP = { beginner: 12, intermediate: 16, advanced: 20 } as const;
const MAX_EXERCISES = 9;
/** A comeback keeps the setup light. */
const RETURN_MAX_EXERCISES = 6;
/** No exercise is set up for a single set (deload weeks excepted), unless nothing else fits. */
const MIN_SETS = 2;
const SET_REP_S = 3;
/** Rest added between two exercises in the live session (= TRANSITION_REST_BONUS_S, session controller). */
export const TRANSITION_S = 30;
/** Getting an exercise ready: walking to it, setting the bench, loading plates (by load kind). */
const SETUP_S: Record<Exercise['loadKind'], number> = {
	barbell: 90,
	dumbbell_pair: 45,
	dumbbell_single: 40,
	kettlebell: 30,
	band: 30,
	bodyweight: 20,
	bodyweight_plus: 30
};
/** Isolation slots kept for hypertrophy (arms, shoulders, legs are under-served by compounds). */
const ISOLATION_QUOTA = (avail: number) => (avail >= 40 ? 2 : 1);

type MuscleCount = Record<Muscle, number>;
const zero = (): MuscleCount => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as MuscleCount;

interface Week {
	done: MuscleCount;
	ref: MuscleCount | null;
	sessionsDone: number;
}

/** Primary-muscle sets per calendar week (Monday UTC). */
export function weeklyVolume(env: Env): Week {
	const byWeek = new Map<number, MuscleCount>();
	for (const s of env.j.sets) {
		const ex = env.port.byId(s.exerciseId);
		if (!ex) continue;
		const w = weekStartOf(s.at);
		let c = byWeek.get(w);
		if (!c) byWeek.set(w, (c = zero()));
		for (const m of ex.primary) c[m]++;
	}
	const thisWeek = weekStartOf(env.now);
	// A deload week is not a reference: the week after it may go back up.
	const deloadWeeks = new Set(
		env.j.deloads.filter((d) => d.decision === 'accepted').map((d) => weekStartOf(d.weekStart))
	);
	const prior = [...byWeek.keys()]
		.filter((w) => w < thisWeek && !deloadWeeks.has(w))
		.sort((a, b) => b - a);
	const sessionsDone = sessionTallies(env.ctx.events).filter(
		(t) =>
			weekStartOf(t.startedAt) === thisWeek &&
			t.startedAt <= env.now &&
			(t.status === 'running' || countsAsSession(t))
	).length;
	return {
		done: byWeek.get(thisWeek) ?? zero(),
		ref: prior.length ? (byWeek.get(prior[0]) as MuscleCount) : null,
		sessionsDone
	};
}

function setSeconds(t: Target): number {
	const one =
		t.holdS !== null
			? t.holdS + 5
			: (t.plannedReps ?? 10) * (SET_REP_S + t.tempo.eccentricS * 0.7 + t.tempo.pauseS * 0.5);
	// Unilateral sets are done once per side.
	return t.exercise.unilateral ? 2 * one + 5 : one;
}

interface Candidate {
	item: Item;
	target: Target;
	restS: number;
}

/**
 * Session length as lived: work (both sides when unilateral), rest between sets, the longer rest
 * between two exercises, and setting up each exercise (plates take longest). No rest after the last
 * set.
 */
function estimateSeconds(cands: readonly Candidate[], pairs: Map<number, number>): number {
	let total = 0;
	let units = 0;
	const seen = new Set<number>();
	cands.forEach((c, i) => {
		if (seen.has(i)) return;
		units++;
		const partner = pairs.get(i);
		if (partner !== undefined) {
			const d = cands[partner];
			seen.add(partner);
			const n = Math.max(c.item.sets, d.item.sets);
			total +=
				n * (setSeconds(c.target) + setSeconds(d.target) + Math.max(c.restS, d.restS)) +
				SETUP_S[c.item.ex.loadKind] +
				SETUP_S[d.item.ex.loadKind];
		} else {
			total += c.item.sets * (setSeconds(c.target) + c.restS) + SETUP_S[c.item.ex.loadKind];
		}
	});
	const lastRest = cands.length ? cands[cands.length - 1].restS : 0;
	return Math.max(0, total - lastRest + Math.max(0, units - 1) * TRANSITION_S);
}

function pairUp(cands: readonly Candidate[], enabled: boolean): Map<number, number> {
	const pairs = new Map<number, number>();
	if (!enabled) return pairs;
	for (let i = 0; i + 1 < cands.length; i++) {
		if (pairs.has(i)) continue;
		const a = cands[i];
		const b = cands[i + 1];
		if (a.item.sets === b.item.sets && opposing(a.item.ex, b.item.ex) && !pairs.has(i + 1)) {
			pairs.set(i, i + 1);
			pairs.set(i + 1, i);
			i++;
		}
	}
	return pairs;
}

/** A harder variant stays out until its easier neighbour has been practised for a while. */
function locked(env: Env, ex: Exercise): boolean {
	if (!ex.easier || env.j.exSessions(ex.id).length) return false;
	const easier = env.port.byId(ex.easier);
	return !!easier && env.port.feasible(easier) && env.j.exSessions(easier.id).length < 6;
}

/** The ladder moved on to the harder variant: the easier one is left alone. */
function superseded(env: Env, ex: Exercise): boolean {
	const mine = env.j.exSessions(ex.id);
	if (!mine.length || !ex.harder) return false;
	const hard = env.j.exSessions(ex.harder);
	return (
		hard.length > 0 &&
		hard[0].rung === 'variant' &&
		hard[hard.length - 1].at > mine[mine.length - 1].at
	);
}

interface PlanOptions {
	availableMin: number;
	readiness: Readiness | null;
	avoid?: readonly string[];
	/** Slot of the week to plan; default: the next one after the last session. */
	slot?: SlotId;
}

export function planDetailed(env: Env, opts: PlanOptions): PlanDetail {
	const detail = planWithFloor(env, opts, MIN_SETS);
	// An empty plan would read as a free session: when only single sets of weekly room are left,
	// they are better than nothing.
	return detail.plan.blocks.length ? detail : planWithFloor(env, opts, 1);
}

function planWithFloor(env: Env, opts: PlanOptions, floor: number): PlanDetail {
	const { port, j, now } = env;
	const avail = clamp(opts.availableMin, 10, 120);
	const readiness = opts.readiness;
	const exp = env.experience;
	const lastEvent = env.ctx.events.length ? env.ctx.events[env.ctx.events.length - 1].id : '';
	const template = templateFor(env.profile.sessionsPerWeek);
	const slot = opts.slot ?? nextSlots(env, 1)[0];
	const inSlot = new Set<Muscle>(SLOT_MUSCLES[slot]);
	const sessionId = 'S' + hash(now, lastEvent, avail, readiness, j.sessionIds.length, slot);
	const recovery = env.recovery();
	const fatigue = env.fatigue();
	const dl = env.deload();
	const week = weeklyVolume(env);
	const aff = affinities(j, preferencePriors(env));
	const avoid = opts.avoid ?? [];
	const sessionsLeft = Math.max(1, env.profile.sessionsPerWeek - week.sessionsDone);

	// Weekly volume targets (never more than ref + 1 per muscle).
	const cautionsActive = j.cautions.some((c) => now - c.at < 14 * DAY_MS && c.at <= now);
	const tracked = env.exercisesTracked();
	const declining = tracked.some((e) => env.models().byEx.get(e.id)?.filter.trend() === 'decline');
	const canGrow =
		!dl.active &&
		!cautionsActive &&
		!declining &&
		env.loadRatio().level === 'normal' &&
		dl.signal === null;
	const target: MuscleCount = zero();
	const hardCap: MuscleCount = zero();
	for (const m of MUSCLES) {
		const ref = week.ref ? week.ref[m] : null;
		let t: number;
		if (ref === null) t = MIN_EFFECTIVE[exp];
		else if (ref === 0) t = Math.min(MIN_EFFECTIVE[exp], 3);
		else t = Math.min(WEEKLY_CAP[exp], ref + (canGrow ? 1 : 0));
		if (env.returning && ref) t = Math.max(1, Math.floor(0.8 * t));
		if (dl.active) t = Math.ceil(t * 0.6);
		target[m] = t;
		hardCap[m] = ref ? Math.min(ref + 1, WEEKLY_CAP[exp]) : WEEKLY_CAP[exp];
		if ((env.returning || dl.active) && ref) hardCap[m] = Math.min(hardCap[m], t);
	}
	const room: MuscleCount = zero();
	const need: MuscleCount = zero();
	for (const m of MUSCLES) {
		// A muscle outside this slot waits for its own session of the week.
		room[m] = recovery[m] === 2 || !inSlot.has(m) ? 0 : Math.max(0, hardCap[m] - week.done[m]);
		const remaining = Math.max(0, Math.min(target[m], hardCap[m]) - week.done[m]);
		// Spread over the sessions left that train this muscle (half of them in upper / lower).
		const left = Math.max(1, Math.round(sessionsLeft * shareOf(template, m)));
		need[m] = Math.min(room[m], Math.ceil(remaining / left));
		// A deload week does not fill the time: each session keeps its share of the lowered weekly volume.
		if (dl.active) room[m] = need[m];
	}

	// Candidate exercises.
	const used = new Set<string>();
	const recentIds = j.sessionIds
		.slice(-3)
		.flatMap((id) => [
			...new Set(j.sets.filter((s) => s.sessionId === id).map((s) => s.exerciseId))
		]);
	const pool = port
		.all()
		.filter((e) => port.feasible(e) && !superseded(env, e) && !locked(env, e))
		.sort((a, b) => a.id.localeCompare(b.id));
	const baseSets = (ex: Exercise) =>
		env.profile.goal === 'strength' && isCompound(ex) ? 4 : ex.pattern === 'isolation' ? 2 : 3;

	const cache = new Map<string, Target>();
	const targetOf = (ex: Exercise): Target => {
		let t = cache.get(ex.id);
		if (!t) {
			t = applyGuards(env, targetFor(env, ex, readiness));
			cache.set(ex.id, t);
		}
		return t;
	};

	const maxExercises = env.returning ? RETURN_MAX_EXERCISES : MAX_EXERCISES;
	const minSets = dl.active ? 1 : floor;

	const cands: Candidate[] = [];
	const allocated: MuscleCount = zero();
	let rank = 0;

	const score = (ex: Exercise, budget: MuscleCount): number => {
		if (!ex.primary.length || ex.primary.some((m) => budget[m] < 1 || room[m] < minSets)) return -1;
		let s = ex.primary.reduce((a, m) => a + Math.min(budget[m], 3), 0);
		if (isCompound(ex)) s += 2 + 0.5 * ex.primary.length;
		// The slot's patterns lean the choice, never against a declared dislike.
		if (favours(slot, ex) && (aff.get(ex.id) ?? 0) >= 0) s += SLOT_FAVOUR_BONUS;
		s += aff.get(ex.id) ?? 0;
		const sess = j.exSessions(ex.id);
		if (sess.length && now - sess[sess.length - 1].at < 21 * DAY_MS) s += 0.3;
		s -= (0.25 * recentIds.filter((id) => id === ex.id).length) / 1;
		// « Proposer une autre séance »: each time it was proposed halves its appeal (never below zero).
		const seen = avoid.filter((id) => id === ex.id).length;
		if (seen && s > 0) s *= 0.5 ** seen;
		return s;
	};

	/** Two rungs of one variant chain never share a session. */
	const sameChain = (ex: Exercise) =>
		cands.some((c) => c.item.ex.easier === ex.id || c.item.ex.harder === ex.id);

	const pick = (budget: MuscleCount): Exercise | null => {
		let best: Exercise | null = null;
		let bs = 0;
		for (const ex of pool) {
			if (used.has(ex.id) || sameChain(ex)) continue;
			const s = score(ex, budget);
			if (s > bs + 1e-9) {
				bs = s;
				best = ex;
			}
		}
		return best;
	};

	const build = (ex: Exercise, budget: MuscleCount, maxSets: number): Candidate | null => {
		const t = targetOf(ex);
		const real = t.exercise;
		if (used.has(real.id) || !port.feasible(real)) return null;
		// A need below the floor is rounded up, never past the weekly room.
		const fits = ex.primary.map((m) => Math.floor(Math.min(room[m], Math.max(minSets, budget[m]))));
		let sets = Math.min(baseSets(real), maxSets, ...fits);
		if (readiness === 'tired') sets = Math.max(minSets, sets - 1);
		const heavyFatigue = ex.primary.some((m) => recovery[m] === 1 && fatigue[m] > 2.8);
		if (heavyFatigue && sets >= 3) sets -= 1;
		if (sets < minSets) return null;
		const restS =
			env.settings.session.rest === 'fixed'
				? env.settings.session.fixedRestS
				: usefulRest(env.models(), real.id, real.defaultRestS);
		return {
			item: {
				ex: real,
				sets,
				load: t.load,
				repsHint: t.plannedReps ?? 10,
				order: rank,
				primary: ex.primary
			},
			target: t,
			restS: clamp(restS, 30, 240)
		};
	};
	const commit = (c: Candidate, orig: Exercise) => {
		used.add(orig.id);
		used.add(c.item.ex.id);
		rank++;
		for (const m of c.item.primary) {
			allocated[m] += c.item.sets;
			room[m] = Math.max(0, room[m] - c.item.sets);
			need[m] = Math.max(0, need[m] - c.item.sets);
		}
		cands.push(c);
	};

	for (let guard = 0; guard < 40 && cands.length < maxExercises; guard++) {
		const ex = pick(need);
		if (!ex) break;
		const c = build(ex, need, 5);
		if (c) commit(c, ex);
		else used.add(ex.id);
	}

	// Hypertrophy: a few isolation exercises, kept when the session has to shrink.
	const protectedIso = new Set<Candidate>();
	if (env.profile.goal === 'hypertrophy') {
		const quota = ISOLATION_QUOTA(avail);
		for (const c of cands)
			if (!isCompound(c.item.ex) && protectedIso.size < quota) protectedIso.add(c);
		for (
			let guard = 0;
			guard < 20 && protectedIso.size < quota && cands.length < maxExercises;
			guard++
		) {
			let best: Exercise | null = null;
			let bs = 0;
			for (const ex of pool) {
				if (isCompound(ex) || used.has(ex.id) || sameChain(ex)) continue;
				const s = score(ex, room);
				if (s > bs + 1e-9) {
					bs = s;
					best = ex;
				}
			}
			if (!best) break;
			const c = build(best, room, 3);
			if (c) {
				commit(c, best);
				protectedIso.add(c);
			} else used.add(best.id);
		}
	}

	const speedy = avail <= 30;
	const layout = () => {
		const ordered = orderItems(
			cands.map((c) => c.item),
			port
		);
		const byEx = new Map(cands.map((c) => [c.item.ex.id, c]));
		const list = ordered.map((it) => byEx.get(it.ex.id) as Candidate);
		const pairs = pairUp(list, speedy);
		return { list, pairs, min: estimateSeconds(list, pairs) / 60 };
	};

	// Shrink to the time available.
	let lay = layout();
	while (lay.min > avail && cands.length > 0) {
		const reducible = [...cands]
			.filter((c) => c.item.sets > 2)
			.sort(
				(a, b) =>
					Number(isCompound(a.item.ex)) - Number(isCompound(b.item.ex)) ||
					b.item.order - a.item.order
			);
		if (reducible.length) {
			reducible[0].item.sets--;
			for (const m of reducible[0].item.ex.primary) room[m]++;
		} else if (cands.length > 1) {
			// Drop the least useful exercise; protected isolation goes last.
			const iso = [...cands].sort(
				(a, b) =>
					Number(protectedIso.has(a)) - Number(protectedIso.has(b)) ||
					Number(isCompound(a.item.ex)) - Number(isCompound(b.item.ex)) ||
					b.item.order - a.item.order
			)[0];
			cands.splice(cands.indexOf(iso), 1);
			for (const m of iso.item.ex.primary) room[m] += iso.item.sets;
		} else if (cands[0].item.sets > 1) cands[0].item.sets--;
		else break;
		lay = layout();
	}

	// Fill up to the time available, inside the weekly volume room.
	for (let guard = 0; guard < 40 && lay.min < avail - 2.5; guard++) {
		const addable = [...cands]
			.filter(
				(c) =>
					c.item.sets < (isCompound(c.item.ex) ? 5 : 4) &&
					c.item.ex.primary.every((m) => room[m] >= 1)
			)
			.sort(
				(a, b) =>
					Number(isCompound(b.item.ex)) - Number(isCompound(a.item.ex)) ||
					a.item.sets - b.item.sets ||
					a.item.order - b.item.order
			);
		let moved = false;
		const bump = (group: Candidate[], d: 1 | -1) => {
			for (const g of group) {
				g.item.sets += d;
				for (const m of g.item.ex.primary) room[m] -= d;
			}
		};
		// Tired: the set taken off each exercise is not filled back in.
		for (const c of readiness === 'tired' ? [] : addable) {
			const at = lay.list.indexOf(c);
			const partnerAt = lay.pairs.get(at);
			const partner = partnerAt !== undefined ? lay.list[partnerAt] : null;
			const groups: Candidate[][] = [[c]];
			if (partner && partner.item.sets < 5 && partner.item.ex.primary.every((m) => room[m] >= 1))
				groups.push([c, partner]);
			for (const g of groups) {
				bump(g, 1);
				const l2 = layout();
				if (l2.min <= avail + 0.25) {
					lay = l2;
					moved = true;
					break;
				}
				bump(g, -1);
			}
			if (moved) break;
		}
		if (!moved && cands.length < maxExercises) {
			const ex = pick(room);
			if (ex) {
				const c = build(ex, room, 3);
				if (!c) used.add(ex.id);
				else {
					cands.push(c);
					const l2 = layout();
					cands.pop();
					if (l2.min <= avail + 0.25) {
						commit(c, ex);
						lay = layout();
					} else used.add(ex.id);
					moved = true;
				}
			}
		}
		if (!moved) break;
	}

	// Build the plan.
	const suggestions: Suggestion[] = [];
	const blocks: ExerciseBlock[] = [];
	lay.list.forEach((c, i) => {
		const t = c.target;
		const blockId = `${sessionId}-b${i}`;
		let sugId: string | null = null;
		if (!t.quiet) {
			const s = suggestionOfTarget(t, sessionId);
			suggestions.push(s);
			sugId = s.id;
			const last = env.j.exSessions(t.exercise.id);
			const lastSets = last.length ? last[last.length - 1].sets.length : null;
			if (lastSets !== null && lastSets !== c.item.sets) {
				suggestions.push(
					makeSuggestion({
						exerciseId: t.exercise.id,
						sessionId,
						field: 'sets',
						value: c.item.sets,
						previous: lastSets,
						reasonKey: c.item.sets > lastSets ? 'sets.up' : 'sets.down',
						params: { sets: c.item.sets },
						data: [{ label: 'Dernière fois', value: `${lastSets} séries`, note: null }],
						confidence: t.confidence,
						rung: null
					})
				);
			}
		}
		const sets: PlannedSet[] = [];
		for (let k = 0; k < c.item.sets; k++)
			sets.push({
				index: k,
				mode: t.exercise.mode,
				load: t.load,
				repsMin: t.exercise.mode === 'isometric' ? null : t.repsMin,
				repsMax: t.exercise.mode === 'isometric' ? null : t.repsMax,
				plannedReps:
					t.exercise.mode === 'isometric'
						? null
						: (t.repsBySet?.[Math.min(k, t.repsBySet.length - 1)] ?? t.plannedReps),
				holdS: t.exercise.mode === 'isometric' ? t.holdS : null,
				tempo: t.tempo,
				rirTarget: t.rirTarget,
				source: t.source,
				suggestionId: sugId
			});
		const partner = lay.pairs.get(i);
		blocks.push({
			blockId,
			exerciseId: t.exercise.id,
			sets,
			restS: partner !== undefined ? Math.max(c.restS, lay.list[partner].restS) : c.restS,
			supersetWith: partner !== undefined ? `${sessionId}-b${partner}` : null,
			rung: t.rung
		});
	});

	// Plateau, deload and frequency proposals.
	if (!env.settings.coach.autonomy.startsWith('log')) {
		for (const c of lay.list) {
			const s = progressionSignals(env, c.target.exercise, sessionId);
			if (s) suggestions.push(s);
		}
		if (dl.due && env.settings.coach.deloads !== 'never') {
			const key =
				dl.signal === 'drop'
					? 'deload.signal.drop'
					: dl.signal === 'overload'
						? 'deload.signal.overload'
						: 'deload.due';
			suggestions.push(
				makeSuggestion({
					exerciseId: null,
					sessionId,
					field: 'deload',
					value: { weekStart: dl.weekStart },
					previous: null,
					reasonKey: key,
					params: { weeks: dl.weeksSince },
					data: [
						{
							label: 'Semaines depuis le dernier allègement',
							value: String(dl.weeksSince),
							note: `seuil ${dl.threshold}`
						},
						{
							label: 'Charge 7 j / 28 j',
							value: env.loadRatio().ratio.toFixed(2).replace('.', ','),
							note: null
						}
					],
					confidence: dl.signal ? 3 : 4,
					rung: null
				})
			);
		}
		const hb = habits(j, now);
		if (env.sessionsCount >= 6 && Math.abs(hb.realPerWeek - env.profile.sessionsPerWeek) >= 1) {
			const n = clamp(Math.round(hb.realPerWeek), 1, 6);
			if (n !== env.profile.sessionsPerWeek)
				suggestions.push(
					makeSuggestion({
						exerciseId: null,
						sessionId,
						field: 'frequency',
						value: n,
						previous: env.profile.sessionsPerWeek,
						reasonKey: 'frequency.change',
						params: { real: String(hb.realPerWeek.toFixed(1)).replace('.', ','), n },
						data: [
							{
								label: 'Séances par semaine',
								value: String(hb.realPerWeek.toFixed(1)).replace('.', ','),
								note: '3 semaines'
							}
						],
						confidence: 3,
						rung: null
					})
				);
		}
	}

	// Checks, as plain sentences.
	const checks: string[] = [];
	const planned = new Set<Muscle>();
	for (const c of lay.list) for (const m of c.item.ex.primary) planned.add(m);
	const loaded = [...planned].filter((m) => recovery[m] >= 1 && fatigue[m] > 2.8);
	if (!loaded.length) checks.push('✓ Muscles ciblés récupérés');
	for (const m of loaded) {
		const cut = lay.list.find((c) => c.item.ex.primary.includes(m));
		checks.push(
			`! ${MUSCLE_LABEL[m]} : encore sollicité${cut ? `, −1 série à l’exercice «\u00a0${cut.item.ex.name}\u00a0»` : ''}`
		);
	}
	const est = Math.round(lay.min);
	checks.push(
		lay.min < avail - 3 ? `✓ ~${est} min : volume de la semaine atteint` : `✓ ~${est} min`
	);
	if (env.returning && env.gapDays !== null)
		// P10: no absence counter in any text.
		checks.push('✓ Séance de reprise : environ 90\u00a0% de tes charges');
	if (env.calibrating()) checks.push('✓ Séance de calibration : ta réserve te sera demandée');
	const cautioned = lay.list.filter((c) => env.cautionFor(c.target.exercise));
	if (cautioned.length) {
		const zones = new Set(
			cautioned.map((c) => ZONE_LABEL[env.cautionFor(c.target.exercise)!.zone])
		);
		checks.push(
			`! Prudence (${[...zones].join(', ')}) : charges réduites sur ${cautioned.length} exercice${cautioned.length > 1 ? 's' : ''}`
		);
	}
	const consult = env.consultZone();
	if (consult)
		checks.push(
			`! Zone ${ZONE_LABEL[consult]} signalée 3 fois en 30 jours : pense à consulter un professionnel`
		);
	if (dl.active) checks.push('! Semaine d’allègement : −40\u00a0% de volume, réserve +2');
	else if (
		dl.due &&
		env.settings.coach.deloads === 'proposed' &&
		!env.j.deloads.some((d) => d.weekStart === dl.weekStart)
	)
		// the card with the buttons is on Aujourd’hui, only in this case
		checks.push('! Allègement proposé : à confirmer sur Aujourd’hui');
	if (readiness === 'tired') checks.push('! Fatigué : une série en moins par exercice, réserve +1');
	if (
		lay.list.some(
			(c) =>
				isBodyweightEx(c.target.exercise) && c.target.rung !== 'reps' && c.target.rung !== 'load'
		)
	)
		checks.push('✓ Progression sans charge : un barreau de l’échelle est actif');

	return {
		plan: {
			sessionId,
			name: SLOT_NAME[slot],
			blocks,
			estimatedMin: est,
			checks
		},
		suggestions
	};
}
