import type {
	CoachContext,
	Exercise,
	Experience,
	Goal,
	Load,
	Muscle,
	Profile,
	Readiness,
	Settings
} from '../domain';
import { loadRatio } from './estimators/load-ratio';
import { P_STAR } from './estimators/model';
import { replayModels, type Models } from './estimators/replay';
import { buildJournal, type Journal } from './journal';
import type { CatalogPort, PortFactory } from './ports';
import { createCatalogPort } from './catalog-port';
import { familyPrefs, preferencePrior } from '../catalog/families';
import { DAY_MS, HOUR_MS, clamp, weekStartOf } from './util';
import { zonesOf } from './zones';
import { MUSCLES, type BodyZone } from '../domain';

export const CAUTION_DAYS = 14;
export const CYCLE_WEEKS = 5;
export const RETURN_GAP_DAYS = 10;

export interface RepRange {
	min: number;
	max: number;
	cap: number;
}

export interface CautionInfo {
	zone: BodyZone;
	at: number;
}

export interface DeloadState {
	active: boolean;
	due: boolean;
	weeksSince: number;
	threshold: number;
	/** Week start the deload would apply to. */
	weekStart: number;
	signal: 'drop' | 'overload' | null;
}

export function repRange(goal: Goal, bodyweight: boolean): RepRange {
	switch (goal) {
		case 'strength':
			return bodyweight ? { min: 6, max: 8, cap: 10 } : { min: 4, max: 6, cap: 8 };
		case 'fitness':
			return bodyweight ? { min: 12, max: 15, cap: 25 } : { min: 12, max: 15, cap: 20 };
		default:
			return bodyweight ? { min: 8, max: 12, cap: 20 } : { min: 8, max: 12, cap: 15 };
	}
}

export function isBodyweightEx(ex: Exercise): boolean {
	return ex.mode === 'bodyweight_reps';
}

export interface Env {
	ctx: CoachContext;
	port: CatalogPort;
	j: Journal;
	profile: Profile;
	settings: Settings;
	now: number;
	experience: Experience;
	/** Days since the last logged set, null when there is no history. */
	gapDays: number | null;
	returning: boolean;
	sessionsCount: number;
	/** Every filter is still too uncertain (confidence under 3 of 5): badges say "calibrage". */
	calibrating(): boolean;
	/** Model state rebuilt from the journal (strength filters, reserve bias, muscle fatigue). */
	models(): Models;
	/** p* of the Progression setting. */
	pStar(): number;
	cautionFor(ex: Exercise): CautionInfo | null;
	consultZone(): BodyZone | null;
	locked(exerciseId: string): boolean;
	stepHalved(exerciseId: string): boolean;
	rangeFor(ex: Exercise): RepRange;
	rirTarget(ex: Exercise, readiness: Readiness | null): number;
	fatigue(): Record<Muscle, number>;
	recovery(): Record<Muscle, 0 | 1 | 2>;
	loadRatio(): { ratio: number; level: 'normal' | 'high' };
	deload(): DeloadState;
	progressShare(): number;
	exercisesTracked(): Exercise[];
	kg(l: Load): number;
}

const journalCache = new WeakMap<object, { len: number; j: Journal }>();
const portCache = new WeakMap<object, { eq: unknown; port: CatalogPort }>();
const modelCache = new WeakMap<Journal, { port: CatalogPort; pStar: number; models: Models }>();

export function defaultPortFactory(ctx: CoachContext): CatalogPort {
	const hit = portCache.get(ctx.catalog);
	if (hit && hit.eq === ctx.equipment) return hit.port;
	const port = createCatalogPort(ctx.catalog, ctx.equipment);
	portCache.set(ctx.catalog, { eq: ctx.equipment, port });
	return port;
}

function journalOf(events: CoachContext['events']): Journal {
	const hit = journalCache.get(events);
	if (hit && hit.len === events.length) return hit.j;
	const j = buildJournal(events);
	journalCache.set(events, { len: events.length, j });
	return j;
}

export function createEnv(ctx: CoachContext, portFactory: PortFactory = defaultPortFactory): Env {
	const port = portFactory(ctx);
	const j = journalOf(ctx.events);
	const now = ctx.now;
	const memo = new Map<string, unknown>();
	const lazy = <T>(key: string, f: () => T): T => {
		if (!memo.has(key)) memo.set(key, f());
		return memo.get(key) as T;
	};
	const last = j.lastActivityAt();
	const gapDays = last === null ? null : Math.max(0, (now - last) / DAY_MS);
	const pStar =
		P_STAR[
			{ cautious: 'prudente', standard: 'standard', ambitious: 'ambitieuse' }[
				ctx.settings.coach.progression
			] as keyof typeof P_STAR
		];
	const sessionsCount = new Set(j.sets.map((s) => s.sessionId)).size;

	const env: Env = {
		ctx,
		port,
		j,
		profile: j.profile,
		settings: ctx.settings,
		now,
		experience: j.profile.experience,
		gapDays,
		returning: gapDays !== null && gapDays >= RETURN_GAP_DAYS,
		sessionsCount,
		kg: (l) => port.loadKg(l),

		pStar: () => pStar,

		models() {
			const hit = modelCache.get(j);
			if (hit && hit.port === port && hit.pStar === pStar) return hit.models;
			const models = replayModels(j, port, pStar);
			modelCache.set(j, { port, pStar, models });
			return models;
		},

		calibrating() {
			for (const m of env.models().byEx.values())
				if (m.sessions >= 2 && m.filter.confidence() >= 3) return false;
			return true;
		},

		cautionFor(ex) {
			const zones = zonesOf(ex);
			let best: CautionInfo | null = null;
			for (const c of j.cautions) {
				if (c.at > now || now - c.at >= CAUTION_DAYS * DAY_MS) continue;
				const hit = c.exerciseId === ex.id || (c.zone !== 'other' && zones.includes(c.zone));
				if (hit && (!best || c.at > best.at)) best = { zone: c.zone, at: c.at };
			}
			return best;
		},

		consultZone() {
			const counts = new Map<BodyZone, number>();
			for (const c of j.cautions)
				if (c.at <= now && now - c.at < 30 * DAY_MS)
					counts.set(c.zone, (counts.get(c.zone) ?? 0) + 1);
			for (const [z, n] of counts) if (n >= 3) return z;
			return null;
		},

		locked: (id) => j.overrides.get(id) === true,

		stepHalved: (exerciseId) => (env.models().acceptance.get(exerciseId)?.stepFactor ?? 1) < 1,

		rangeFor(ex) {
			const base = repRange(j.profile.goal, isBodyweightEx(ex));
			let acc: { at: number; min: number; max: number } | null = null;
			for (const { suggestion: s } of j.shown.values()) {
				if (s.exerciseId !== ex.id || s.reasonKey !== 'plateau.range') continue;
				const r = j.resolved.get(s.id);
				if (!r || r.outcome === 'refused') continue;
				const v = s.value as { min: number; max: number };
				if (!acc || r.at > acc.at) acc = { at: r.at, min: v.min, max: v.max };
			}
			return acc ? { min: acc.min, max: acc.max, cap: Math.max(base.cap, acc.max) } : base;
		},

		rirTarget(ex, readiness) {
			const d = env.deload();
			const w = d.weeksSince % CYCLE_WEEKS;
			let r = Math.round(3 - (2 * w) / (CYCLE_WEEKS - 1));
			if (j.profile.experience === 'beginner') r += 1;
			if (d.active) r += 2;
			if (env.cautionFor(ex)) r += 2;
			if (readiness === 'tired') r += 1;
			return clamp(r, 1, 5);
		},

		// Expected performance loss per muscle, in percent (recovery: < 1 ready, 1 to 3 recovering, > 3 tired).
		fatigue: () =>
			lazy('fatigue', () => {
				const out = {} as Record<Muscle, number>;
				for (const m of MUSCLES) out[m] = 100 * env.models().fatigue.shift(now / HOUR_MS, m);
				return out;
			}),
		recovery: () =>
			lazy('recovery', () => {
				const out = {} as Record<Muscle, 0 | 1 | 2>;
				for (const m of MUSCLES) out[m] = env.models().fatigue.level(now / HOUR_MS, m).level;
				return out;
			}),
		loadRatio: () => lazy('ratio', () => loadRatio(j.sets, now)),

		exercisesTracked: () =>
			lazy('tracked', () => {
				const ids = new Set(j.sets.map((s) => s.exerciseId));
				return [...ids]
					.map((id) => port.byId(id))
					.filter((e): e is Exercise => !!e && j.exSessions(e.id).length >= 3);
			}),

		progressShare() {
			const t = env.exercisesTracked();
			if (!t.length) return 0;
			let n = 0;
			for (const ex of t) if (env.models().byEx.get(ex.id)?.filter.trend() === 'progress') n++;
			return n / t.length;
		},

		deload() {
			return lazy('deload', () => {
				const thisWeek = weekStartOf(now);
				const sessionStarts = [...j.sessions.values()]
					.map((s) => s.startedAt)
					.sort((a, b) => a - b);
				const accepted = j.deloads.filter((d) => d.decision === 'accepted');
				const active = accepted.some((d) => d.weekStart <= now && now < d.weekStart + 7 * DAY_MS);
				const lastAccepted = accepted.length ? Math.max(...accepted.map((d) => d.weekStart)) : null;
				const origin =
					lastAccepted !== null ? lastAccepted + 7 * DAY_MS : (sessionStarts[0] ?? now);
				const weeksSince = Math.max(0, Math.round((thisWeek - weekStartOf(origin)) / (7 * DAY_MS)));
				const share = env.progressShare();
				const threshold = 4 + Math.round(2 * share);
				const lastOther = [...j.deloads]
					.filter((d) => d.decision !== 'accepted')
					.sort((a, b) => b.at - a.at)[0];
				const snoozed =
					!!lastOther &&
					thisWeek <
						weekStartOf(lastOther.weekStart) + (lastOther.decision === 'refused' ? 14 : 7) * DAY_MS;
				let signal: DeloadState['signal'] = null;
				if (!active && sessionsCount >= 3 && !snoozed) {
					if (dropSignal(env)) signal = 'drop';
					else if (overloadSignal(env)) signal = 'overload';
				}
				const due =
					!active && !snoozed && weeksSince >= 1 && (weeksSince >= threshold || signal !== null);
				const startedThisWeek = sessionStarts.some((s) => s >= thisWeek);
				return {
					active,
					due,
					weeksSince,
					threshold,
					weekStart: startedThisWeek && weeksSince < threshold ? thisWeek + 7 * DAY_MS : thisWeek,
					signal
				};
			});
		}
	};
	return env;
}

/** Performance drop (spec 03): two standardised innovations of the filter <= -2 in a row, on enough exercises. */
function dropSignal(env: Env): boolean {
	let tracked = 0;
	let drops = 0;
	for (const ex of env.exercisesTracked()) {
		const m = env.models().byEx.get(ex.id);
		if (!m || m.sessions < 3 || env.now - m.lastAt > 14 * DAY_MS) continue;
		tracked++;
		if (m.filter.drop()) drops++;
	}
	return drops >= 2 || (tracked <= 2 && drops >= 1);
}

function overloadSignal(env: Env): boolean {
	if (env.loadRatio().level !== 'high') return false;
	const ids = env.j.sessionIds.filter((id) => env.j.sessions.get(id)?.endedAt != null).slice(-2);
	return ids.length === 2 && ids.every((id) => env.j.sessions.get(id)?.feeling === 'hard');
}

const priorCache = new WeakMap<object, { len: number; m: Map<string, number> }>();

/** Starting affinity per exercise from the families liked or avoided at onboarding. */
export function preferencePriors(env: Env): Map<string, number> {
	const events = env.ctx.events;
	const hit = priorCache.get(events);
	if (hit && hit.len === events.length) return hit.m;
	const prefs = familyPrefs(events);
	const m = new Map<string, number>();
	for (const ex of env.port.all()) {
		const v = preferencePrior(prefs, ex);
		if (v) m.set(ex.id, v);
	}
	priorCache.set(events, { len: events.length, m });
	return m;
}
