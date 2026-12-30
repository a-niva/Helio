import type { EffectiveSet } from '$lib/db';
import { activeMs } from '$lib/db/views/workouts';

export interface SessionSummary {
	durationMin: number;
	sets: number;
	volumeKg: number;
	bodyweightReps: number;
	holdS: number;
}

function volumeOf(s: EffectiveSet): number {
	const r = s.result;
	if (r.mode !== 'load_reps' || !r.reps) return 0;
	switch (r.load.kind) {
		case 'implement':
			return r.load.kg * r.load.count * r.reps;
		case 'barbell':
			return r.load.totalKg * r.reps;
		case 'added':
			return r.load.kg * r.reps;
		default:
			return 0;
	}
}

export function summarize(
	sets: readonly EffectiveSet[],
	startedAt: number,
	endedAt: number
): SessionSummary {
	let volumeKg = 0;
	let bodyweightReps = 0;
	let holdS = 0;
	for (const s of sets) {
		volumeKg += volumeOf(s);
		if (s.result.mode === 'bodyweight_reps') bodyweightReps += s.result.reps ?? 0;
		if (s.result.mode === 'isometric') holdS += s.result.holdS ?? 0;
	}
	return {
		durationMin: Math.max(
			1,
			Math.round(activeMs([startedAt, ...sets.map((s) => s.at), endedAt]) / 60000)
		),
		sets: sets.length,
		volumeKg: Math.round(volumeKg),
		bodyweightReps,
		holdS
	};
}
