import type { Journal } from '../journal';
import { clamp, median } from '../util';

export const REST_MIN_S = 30;
export const REST_MAX_S = 240;

/** Rest actually taken (median of non-skipped rests, 6 samples minimum), else the default. */
export function usefulRest(j: Journal, exerciseId: string, defaultS: number): number {
	const samples: number[] = [];
	for (const r of j.rests) {
		if (r.skipped || r.actualS <= 0) continue;
		const s = j.setById.get(r.afterSetEventId);
		if (s && s.exerciseId === exerciseId) samples.push(r.actualS);
	}
	if (samples.length < 6) return clamp(defaultS, REST_MIN_S, REST_MAX_S);
	const m = Math.round(median(samples.slice(-12)) / 5) * 5;
	return clamp(Math.round((0.5 * m + 0.5 * defaultS) / 5) * 5, REST_MIN_S, REST_MAX_S);
}
