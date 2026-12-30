import { activeMs } from '$lib/db/views/workouts';
import { exerciseById } from '$lib/catalog';
import { effectiveSets, type EffectiveSet } from '$lib/db';
import type { Equipment, HelioEvent } from '$lib/domain';
import { formatLoad } from '$lib/session/format';
import { formatNumber } from '$lib/ui/format';
import { findRecords } from './records';

const NBSP = '\u00a0';

export interface HistorySet {
	eventId: string;
	result: EffectiveSet['result'];
	corrected: boolean;
	record: boolean;
}

export interface HistoryExercise {
	exerciseId: string;
	name: string;
	sets: HistorySet[];
	/** "24 kg × 12 · 12 · 11", "14 · 15 · 13 reps", "45 s · 40 s". */
	summary: string;
	record: boolean;
}

export interface HistorySession {
	sessionId: string;
	name: string;
	startedAt: number;
	minutes: number | null;
	setCount: number;
	records: number;
	exercises: HistoryExercise[];
}

/** One line for the sets of an exercise, sharing the load when it is the same. */
export function summarizeSets(
	sets: readonly Pick<EffectiveSet, 'result'>[],
	equipment: Equipment
): string {
	if (sets.length === 0) return '';
	const rs = sets.map((s) => s.result);
	if (rs[0].mode === 'isometric')
		return rs.map((r) => `${formatNumber(r.holdS ?? 0)}${NBSP}s`).join(' · ');
	const reps = rs.map((r) => r.reps ?? 0);
	if (rs.every((r) => r.load.kind === 'none')) return `${reps.join(' · ')}${NBSP}reps`;
	const loads = rs.map((r) => formatLoad(r.load, equipment));
	if (loads.every((l) => l === loads[0])) return `${loads[0]}${NBSP}×${NBSP}${reps.join(' · ')}`;
	return rs.map((r, i) => `${loads[i]}${NBSP}×${NBSP}${reps[i]}`).join(' · ');
}

/** Finished or abandoned sessions that hold at least one set, most recent first. */
export function buildHistory(
	events: readonly HelioEvent[],
	equipment: Equipment
): HistorySession[] {
	const meta = new Map<string, { name: string; startedAt: number; endedAt: number | null }>();
	for (const e of events) {
		if (e.type === 'SessionStarted')
			meta.set(e.payload.sessionId, {
				name: e.payload.plan.name,
				startedAt: e.at,
				endedAt: null
			});
		else if (e.type === 'SessionEnded' || e.type === 'SessionAbandoned') {
			const m = meta.get(e.payload.sessionId);
			if (m) m.endedAt = e.at;
		}
	}
	const sets = effectiveSets(events);
	const recordSets = new Set(findRecords(sets, equipment).map((r) => r.setEventId));
	const bySession = new Map<string, EffectiveSet[]>();
	for (const s of sets) {
		const arr = bySession.get(s.sessionId);
		if (arr) arr.push(s);
		else bySession.set(s.sessionId, [s]);
	}
	const out: HistorySession[] = [];
	for (const [sessionId, list] of bySession) {
		const m = meta.get(sessionId);
		if (!m || m.endedAt === null) continue;
		const byEx = new Map<string, EffectiveSet[]>();
		for (const s of list) {
			const arr = byEx.get(s.exerciseId);
			if (arr) arr.push(s);
			else byEx.set(s.exerciseId, [s]);
		}
		const exercises: HistoryExercise[] = [...byEx].map(([exerciseId, ss]) => {
			const sorted = [...ss].sort((a, b) => a.setIndex - b.setIndex || a.at - b.at);
			const hs = sorted.map((s) => ({
				eventId: s.eventId,
				result: s.result,
				corrected: s.corrected,
				record: recordSets.has(s.eventId)
			}));
			return {
				exerciseId,
				name: exerciseById(exerciseId)?.name ?? exerciseId,
				sets: hs,
				summary: summarizeSets(sorted, equipment),
				record: hs.some((h) => h.record)
			};
		});
		out.push({
			sessionId,
			name: m.name,
			startedAt: m.startedAt,
			minutes: Math.max(
				1,
				Math.round(
					activeMs([m.startedAt, ...list.map((s) => s.at), m.endedAt].sort((a, b) => a - b)) /
						60_000
				)
			),
			setCount: list.length,
			records: exercises.filter((x) => x.record).length,
			exercises
		});
	}
	return out.sort((a, b) => b.startedAt - a.startedAt);
}
