import type { CatalogPort } from '../../../src/lib/coach/ports';
import {
	MUSCLES,
	type ExerciseBlock,
	type Load,
	type Muscle,
	type SetLogged
} from '../../../src/lib/domain';
import type { SimResult } from './sim';
import { DAY } from './sim';

export const loadStr = (l: Load) => JSON.stringify(l);

export function idxIn(port: CatalogPort, exId: string, load: Load): number {
	const ex = port.byId(exId)!;
	const loads = port.achievableLoads(ex);
	const kg = port.loadKg(load);
	let idx = 0;
	loads.forEach((l, i) => {
		if (port.loadKg(l) <= kg + 1e-9) idx = i;
	});
	return idx;
}

export function isAchievable(port: CatalogPort, exId: string, load: Load): boolean {
	const ex = port.byId(exId)!;
	return port.achievableLoads(ex).some((l) => loadStr(l) === loadStr(load));
}

export function loggedSets(r: SimResult): SetLogged[] {
	return r.events.filter((e): e is SetLogged => e.type === 'SetLogged');
}

/** Primary-muscle sets per Monday-based week. */
export function weeklySets(r: SimResult): Map<number, Record<Muscle, number>> {
	const out = new Map<number, Record<Muscle, number>>();
	for (const s of loggedSets(r)) {
		const ex = r.port.byId(s.payload.exerciseId)!;
		const week = Math.floor((s.at - Date.UTC(2026, 0, 5)) / (7 * DAY));
		let w = out.get(week);
		if (!w)
			out.set(week, (w = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>));
		for (const m of ex.primary) w[m]++;
	}
	return out;
}

export interface ExPerf {
	sessionIdx: number;
	at: number;
	modalLoad: Load;
	failed: boolean;
	rung: ExerciseBlock['rung'];
}

/** Per exercise, the performed sessions in order (modal load, failure flag). */
export function perfByExercise(r: SimResult): Map<string, ExPerf[]> {
	const out = new Map<string, ExPerf[]>();
	const planned = new Map<string, ExerciseBlock>();
	r.sessions.forEach((s) => s.plan.blocks.forEach((b) => planned.set(b.blockId, b)));
	const sessionIdx = new Map(r.sessions.map((s, i) => [s.sessionId, i]));
	const groups = new Map<string, SetLogged[]>();
	for (const s of loggedSets(r)) {
		const k = s.payload.sessionId + '|' + s.payload.exerciseId;
		(groups.get(k) ?? groups.set(k, []).get(k)!).push(s);
	}
	for (const sets of groups.values()) {
		const first = sets[0];
		const counts = new Map<string, number>();
		for (const s of sets)
			counts.set(
				loadStr(s.payload.result.load),
				(counts.get(loadStr(s.payload.result.load)) ?? 0) + 1
			);
		const modal = [...counts.entries()].sort(
			(a, b) =>
				b[1] - a[1] ||
				r.port.loadKg(JSON.parse(b[0]) as Load) - r.port.loadKg(JSON.parse(a[0]) as Load)
		)[0][0];
		const failed = sets.some((s) => {
			const p = planned.get(s.payload.blockId)?.sets[s.payload.setIndex];
			return p?.repsMin != null && (s.payload.result.reps ?? 0) < p.repsMin;
		});
		const arr = out.get(first.payload.exerciseId) ?? [];
		arr.push({
			sessionIdx: sessionIdx.get(first.payload.sessionId)!,
			at: first.at,
			modalLoad: JSON.parse(modal) as Load,
			failed,
			rung: planned.get(first.payload.blockId)!.rung
		});
		out.set(first.payload.exerciseId, arr);
	}
	for (const arr of out.values()) arr.sort((a, b) => a.sessionIdx - b.sessionIdx);
	return out;
}
