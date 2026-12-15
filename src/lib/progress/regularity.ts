import type { EffectiveSet } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { GRID_WEEKS, rhythm, type RhythmCell, type RhythmView } from '$lib/engagement/rhythm';

export { GRID_WEEKS };
export type { WeekState } from '$lib/engagement/rhythm';
export type WeekCell = RhythmCell;
export type RegularityView = RhythmView;

/**
 * Weeks of the last six months: at the weekly goal, partial, or paused (empty cell). Never a count of
 * missed days. Single source of truth: `$lib/engagement` (jokers and deload weeks included).
 */
export function regularity(
	sets: readonly EffectiveSet[],
	now: number,
	goal: number,
	events: readonly HelioEvent[] = []
): RegularityView {
	return rhythm(sets, events, now, goal);
}
