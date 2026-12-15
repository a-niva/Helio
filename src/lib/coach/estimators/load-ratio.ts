import type { EffSet } from '../journal';
import { DAY_MS } from '../util';
import { intensityOf } from './fatigue';

export interface LoadRatio {
	ratio: number;
	level: 'normal' | 'high';
}

/** Acute (7 d) over chronic (28 d, per week) weighted set volume. */
export function loadRatio(sets: readonly EffSet[], now: number): LoadRatio {
	let acute = 0;
	let chronic = 0;
	let first = now;
	for (const s of sets) {
		if (s.at > now) continue;
		const age = now - s.at;
		first = Math.min(first, s.at);
		const v = s.w * intensityOf(s);
		if (age < 28 * DAY_MS) chronic += v;
		if (age < 7 * DAY_MS) acute += v;
	}
	if (now - first < 21 * DAY_MS || chronic === 0) return { ratio: 1, level: 'normal' };
	const ratio = acute / (chronic / 4);
	return { ratio, level: ratio > 1.5 ? 'high' : 'normal' };
}
