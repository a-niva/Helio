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
import { muscleFatigue, recoveryLevels } from './estimators/fatigue';
import { loadRatio } from './estimators/load-ratio';
import { estimateResponse, sessionMetric } from './estimators/response';
import { rirBias } from './estimators/rir-bias';
import { buildJournal, type Journal } from './journal';
import type { CatalogPort, PortFactory } from './ports';
import { createSimplePort } from './simple-catalog';
import { DAY_MS, clamp, weekStartOf } from './util';
import { zonesOf } from './zones';
import type { BodyZone } from '../domain';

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
	bias: number;
	experience: Experience;
	/** Days since the last logged set, null when there is no history. */
	gapDays: number | null;
	returning: boolean;
	sessionsCount: number;
	calibrating: boolean;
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

export function defaultPortFactory(ctx: CoachContext): CatalogPort {
	const hit = portCache.get(ctx.catalog);
	if (hit && hit.eq === ctx.equipment) return hit.port;
	const port = createSimplePort(ctx.catalog, ctx.equipment);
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
	const bias = rirBias(j.sets);
	const sessionsCount = new Set(j.sets.map((s) => s.sessionId)).size;

	const env: Env = {
		ctx,
		port,
		j,
		profile: j.profile,
		settings: ctx.settings,
		now,
		bias,
		experience: j.profile.experience,
		gapDays,
		returning: gapDays !== null && gapDays >= RETURN_GAP_DAYS,
		sessionsCount,
		calibrating: sessionsCount < 3,
		kg: (l) => port.loadKg(l),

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

		stepHalved(exerciseId) {
			const ups = [...j.shown.values()]
				.filter(({ suggestion: s }) => {
					if (s.exerciseId !== exerciseId || s.field !== 'load') return false;
					const a = s.value as Load | null;
					const b = s.previous as Load | null;
					return !!a && !!b && port.loadKg(a) > port.loadKg(b);
				})
				.sort((a, b) => a.at - b.at)
				.slice(-3);
			return (
				ups.length === 3 && ups.every((u) => j.resolved.get(u.suggestion.id)?.outcome === 'refused')
			);
		},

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

		fatigue: () => lazy('fatigue', () => muscleFatigue(j.sets, (id) => port.byId(id), now)),
		recovery: () => lazy('recovery', () => recoveryLevels(env.fatigue())),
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
			for (const ex of t)
				if (estimateResponse(j.exSessions(ex.id), ex.mode, env.kg, bias).trend === 'progress') n++;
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

function dropSignal(env: Env): boolean {
	let tracked = 0;
	let drops = 0;
	for (const ex of env.exercisesTracked()) {
		const ses = env.j
			.exSessions(ex.id)
			.filter(
				(s) =>
					s.readiness !== 'tired' &&
					!env.j.cautions.some((c) => s.at >= c.at && s.at - c.at < CAUTION_DAYS * DAY_MS)
			);
		if (ses.length < 3) continue;
		const lastS = ses[ses.length - 1];
		if (env.now - lastS.at > 14 * DAY_MS) continue;
		tracked++;
		const m = ses.slice(-3).map((s) => sessionMetric(s, ex.mode, env.kg, env.bias));
		if (m[2] > 0 && m[2] < 0.93 * m[0] && m[2] <= m[1]) drops++;
	}
	return drops >= 2 || (tracked <= 2 && drops >= 1);
}

function overloadSignal(env: Env): boolean {
	if (env.loadRatio().level !== 'high') return false;
	const ids = env.j.sessionIds.filter((id) => env.j.sessions.get(id)?.endedAt != null).slice(-2);
	return ids.length === 2 && ids.every((id) => env.j.sessions.get(id)?.feeling === 'hard');
}
