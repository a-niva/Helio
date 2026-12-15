import type { PersonalMapping } from '$lib/domain';
import type { VoiceStats } from '$lib/voice';

export const TEST_TARGET = 20;
/** Median delay above which the voice is judged hard to use. */
export const SLOW_MEDIAN_MS = 1500;

export type Verdict = 'good' | 'learned' | 'hard';

/** Verdict L-27 from the recognition measures of the test. */
export function verdictOf(stats: VoiceStats, target = TEST_TARGET): Verdict {
	const heard = stats.recognized + stats.learned.length;
	if (heard < Math.ceil(target * 0.8)) return 'hard';
	if (stats.medianLatencyMs !== null && stats.medianLatencyMs > SLOW_MEDIAN_MS) return 'hard';
	return stats.learned.length > 0 ? 'learned' : 'good';
}

export type CellState = 'todo' | 'ok' | 'fill';

/** State of the 1..target grid: ok = heard, fill = filled in by the counter or heard as a learned word. */
export function gridCells(
	reached: readonly number[],
	filled: readonly number[],
	learned: readonly PersonalMapping[],
	target = TEST_TARGET
): CellState[] {
	const ok = new Set(reached);
	const fill = new Set([...filled, ...learned.map((l) => l.n)]);
	return Array.from({ length: target }, (_, i) => {
		const n = i + 1;
		if (fill.has(n)) return 'fill';
		return ok.has(n) ? 'ok' : 'todo';
	});
}

/** Adds learned words to the saved list, one entry per word. */
export function mergeMappings(
	saved: readonly PersonalMapping[],
	learned: readonly PersonalMapping[]
): PersonalMapping[] {
	const out = [...saved];
	for (const l of learned) {
		const i = out.findIndex((m) => m.word === l.word);
		if (i >= 0) out[i] = l;
		else out.push(l);
	}
	return out;
}

export function removeMapping(saved: readonly PersonalMapping[], word: string): PersonalMapping[] {
	return saved.filter((m) => m.word !== word);
}

export function roundedMs(ms: number | null): string {
	return ms === null ? '—' : String(Math.round(ms));
}
