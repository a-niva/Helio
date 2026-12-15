import { createCoachEngine, type CoachEngineX } from '../../../src/lib/coach/engine';
import { createSimplePort } from '../../../src/lib/coach/simple-catalog';
import type { CatalogPort } from '../../../src/lib/coach/ports';
import {
	DEFAULT_SETTINGS,
	type BodyZone,
	type CoachContext,
	type Equipment,
	type Exercise,
	type HelioEvent,
	type Load,
	type Profile,
	type SessionPlan,
	type SetAdjustment,
	type SetResult,
	type Suggestion,
	type Tempo
} from '../../../src/lib/domain';
import { CATALOG, equipmentWith } from './fixtures';

export const DAY = 86_400_000;
export const START = Date.UTC(2026, 0, 5, 18, 0, 0); // a Monday

export interface Scenario {
	name: string;
	weeks: number;
	maxKg: number;
	/** True strength at day 0: e1RM (kg per implement), bodyweight reps at zero reserve, or hold seconds. */
	base: Record<string, number>;
	/** Weekly growth of the true strength. */
	growth: number;
	frozen?: { from: number; to: number; ids: string[] };
	vacation?: { from: number; to: number };
	pain?: { week: number; zone: BodyZone };
	refusePlateau?: boolean;
	availableMin?: number;
	profile?: Partial<Profile>;
	seed?: number;
}

export interface SimSession {
	sessionId: string;
	at: number;
	/** Number of events present when the plan was computed. */
	eventCount: number;
	plan: SessionPlan;
	suggestions: Suggestion[];
	adjustments: SetAdjustment[];
	week: number;
}

export interface SimResult {
	scenario: Scenario;
	events: HelioEvent[];
	sessions: SimSession[];
	equipment: Equipment;
	port: CatalogPort;
	ctxAt(i: number): CoachContext;
	finalCtx(now?: number): CoachContext;
	painAt: number | null;
}

function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function tempoFactor(t: Tempo): number {
	if (t.eccentricS >= 4) return 0.7;
	if (t.eccentricS >= 3) return t.pauseS > 0 ? 0.8 : 0.85;
	return 1;
}

export const DEFAULT_BASE: Record<string, number> = {
	'goblet-squat': 16,
	'bulgarian-split-squat': 14,
	'db-bench-press': 18,
	'push-up': 14,
	'feet-elevated-push-up': 9,
	'archer-push-up': 5,
	'one-arm-row': 22,
	'renegade-row': 16,
	'db-shoulder-press': 14,
	'lateral-raise': 6,
	'band-lateral-raise': 8,
	'romanian-deadlift': 24,
	'glute-bridge': 20,
	'biceps-curl': 10,
	'triceps-extension': 12,
	plank: 30,
	'plank-reach': 20
};

export function runSim(sc: Scenario, engine: CoachEngineX = createCoachEngine()): SimResult {
	const rand = rng(sc.seed ?? 42);
	const equipment = equipmentWith(sc.maxKg);
	const port = createSimplePort(CATALOG, equipment);
	const settings = DEFAULT_SETTINGS;
	const events: HelioEvent[] = [];
	const sessions: SimSession[] = [];
	let n = 0;
	const id = (p: string) => `${p}${++n}`;
	const push = (at: number, e: Omit<HelioEvent, 'id' | 'at' | 'v'>) =>
		events.push({ id: id('e'), at, v: 1, ...e } as HelioEvent);

	const profile: Profile = {
		goal: 'hypertrophy',
		experience: 'beginner',
		sessionsPerWeek: 3,
		sessionMinutes: 45,
		bodyKg: null,
		...sc.profile
	};
	push(START - DAY, { type: 'ProfileSet', payload: { profile } });
	push(START - DAY, { type: 'EquipmentChanged', payload: { equipment } });

	const strength: Record<string, number> = { ...DEFAULT_BASE, ...sc.base };
	let painAt: number | null = null;
	let prevWeek = -1;

	for (let week = 0; week < sc.weeks; week++) {
		for (const dow of [0, 2, 4]) {
			const inVacation = sc.vacation && week >= sc.vacation.from && week <= sc.vacation.to;
			if (inVacation) {
				continue;
			}
			const at = START + (week * 7 + dow) * DAY;
			// Growth of the true strength, one third of a week per session.
			for (const exId of Object.keys(strength)) {
				const frozen =
					sc.frozen &&
					week >= sc.frozen.from &&
					week <= sc.frozen.to &&
					sc.frozen.ids.includes(exId);
				if (!frozen) strength[exId] *= 1 + sc.growth / 3;
			}
			if (sc.vacation && week === sc.vacation.to + 1 && prevWeek <= sc.vacation.from - 1) {
				for (const exId of Object.keys(strength)) strength[exId] *= 0.97;
			}
			prevWeek = week;

			if (sc.pain && week === sc.pain.week && dow === 2) {
				painAt = at - 3_600_000;
				push(painAt, {
					type: 'CautionReported',
					payload: { zone: sc.pain.zone, exerciseId: null }
				});
			}

			const ctx: CoachContext = { now: at, events, catalog: CATALOG, equipment, settings };
			const eventCount = events.length;
			const detail = engine.planSessionDetailed(ctx, {
				availableMin: sc.availableMin ?? 45,
				readiness: null
			});
			const plan = detail.plan;
			for (const s of detail.suggestions) {
				push(at, { type: 'SuggestionShown', payload: { suggestion: s } });
				const refuse = sc.refusePlateau && s.reasonKey === 'plateau.range';
				if (s.field === 'deload')
					push(at, {
						type: 'DeloadDecision',
						payload: {
							weekStart: (s.value as { weekStart: number }).weekStart,
							decision: 'accepted'
						}
					});
				push(at, {
					type: 'SuggestionResolved',
					payload: {
						suggestionId: s.id,
						outcome: refuse ? 'refused' : 'accepted',
						finalValue: s.value
					}
				});
			}
			push(at, {
				type: 'SessionStarted',
				payload: { sessionId: plan.sessionId, plan, readiness: null }
			});

			const adjustments: SetAdjustment[] = [];
			let t = at + 60_000;
			const bad = rand() < 0.1;
			for (const block of plan.blocks) {
				const ex = port.byId(block.exerciseId) as Exercise;
				const overrides = new Map<
					number,
					Partial<{ load: Load; reps: number; tempo: Tempo; hold: number }>
				>();
				for (const planned of block.sets) {
					const o = overrides.get(planned.index) ?? {};
					const load = o.load ?? planned.load;
					const tempo = o.tempo ?? planned.tempo;
					const plannedReps = o.reps ?? planned.plannedReps;
					const maxReps = (planned.repsMax ?? 12) + (rand() < 0.12 ? 3 : 0);
					const rirT = planned.rirTarget ?? 2;
					const noise = [-1, 0, 0, 1][Math.floor(rand() * 4)];
					let reps: number | null = null;
					let holdS: number | null = null;
					let rir: number | null = null;
					if (ex.mode === 'isometric') {
						const cap = strength[ex.id] * (bad ? 0.8 : 1);
						const target = o.hold ?? planned.holdS ?? 20;
						holdS = cap >= target ? target : Math.floor(cap);
					} else {
						const kg = port.loadKg(load);
						const e = strength[ex.id] * tempoFactor(tempo) * (bad ? 0.8 : 1);
						const rtf = ex.mode === 'bodyweight_reps' ? e : 30 * (e / Math.max(kg, 0.5) - 1);
						reps = Math.max(0, Math.min(maxReps, Math.floor(rtf - rirT + noise)));
						rir = Math.max(0, Math.min(5, Math.floor(rtf - reps)));
						void plannedReps;
					}
					const result: SetResult = {
						mode: ex.mode,
						load,
						reps,
						holdS,
						rir,
						tempo,
						side: 'both'
					};
					const setId = id('s');
					events.push({
						id: setId,
						at: t,
						v: 1,
						type: 'SetLogged',
						payload: {
							sessionId: plan.sessionId,
							blockId: block.blockId,
							exerciseId: ex.id,
							setIndex: planned.index,
							result,
							channel: 'tap',
							voiceFilled: []
						}
					});
					t += 40_000;
					push(t, {
						type: 'RestEnded',
						payload: {
							sessionId: plan.sessionId,
							afterSetEventId: setId,
							plannedS: block.restS,
							actualS: block.restS + Math.floor(rand() * 20) - 10,
							skipped: false
						}
					});
					t += block.restS * 1000;
					const adj = engine.adjustAfterSet({ ...ctx, now: t, events }, plan.sessionId, setId);
					for (const a of adj) {
						adjustments.push(a);
						const cur = overrides.get(a.setIndex) ?? {};
						if (a.suggestion.field === 'load') cur.load = a.suggestion.value as Load;
						if (a.suggestion.field === 'reps') cur.reps = a.suggestion.value as number;
						if (a.suggestion.field === 'tempo') cur.tempo = a.suggestion.value as Tempo;
						if (a.suggestion.field === 'hold') cur.hold = a.suggestion.value as number;
						overrides.set(a.setIndex, cur);
					}
				}
			}
			push(at + plan.estimatedMin * 60_000, {
				type: 'SessionEnded',
				payload: { sessionId: plan.sessionId, feeling: 'ok' }
			});
			sessions.push({
				sessionId: plan.sessionId,
				at,
				eventCount,
				plan,
				suggestions: detail.suggestions,
				adjustments,
				week
			});
		}
	}

	return {
		scenario: sc,
		events,
		sessions,
		equipment,
		port,
		painAt,
		ctxAt: (i) => ({
			now: sessions[i].at,
			events: events.slice(0, sessions[i].eventCount),
			catalog: CATALOG,
			equipment,
			settings
		}),
		finalCtx: (now) => ({
			now: now ?? sessions[sessions.length - 1].at + DAY,
			events,
			catalog: CATALOG,
			equipment,
			settings
		})
	};
}

export const SCENARIOS = {
	progression: {
		name: 'progression',
		weeks: 26,
		maxKg: 40,
		base: {},
		growth: 0.015
	} satisfies Scenario,
	capped: {
		name: 'capped',
		weeks: 26,
		maxKg: 24,
		base: {
			'one-arm-row': 30,
			'goblet-squat': 28,
			'renegade-row': 20,
			'bulgarian-split-squat': 22
		},
		growth: 0.025
	} satisfies Scenario,
	plateau: {
		name: 'plateau',
		weeks: 26,
		maxKg: 40,
		base: { 'db-bench-press': 22 },
		growth: 0.01,
		frozen: { from: 5, to: 20, ids: ['db-bench-press'] },
		refusePlateau: true
	} satisfies Scenario,
	shoulderPain: {
		name: 'shoulder-pain',
		weeks: 26,
		maxKg: 40,
		base: {},
		growth: 0.012,
		pain: { week: 10, zone: 'shoulder' }
	} satisfies Scenario,
	vacation: {
		name: 'vacation',
		weeks: 26,
		maxKg: 40,
		base: {},
		growth: 0.015,
		vacation: { from: 12, to: 14 }
	} satisfies Scenario
};
