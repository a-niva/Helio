import type { SessionState } from '$lib/db';
import type { SessionStateName } from '$lib/ui/SessionState.svelte';
import type { MicPermission } from '$lib/voice/mic';
import { visibleBlocks } from './view';

/** Input of SessionProgress (vision v4 §5.1): exercises finished, total, 1-based current. */
export interface ExerciseProgress {
	done: number;
	total: number;
	current: number;
	/** Free session: no fixed total, the next exercise is still to be picked. */
	open: boolean;
}

/**
 * Exercise-level progress of a session. Consecutive blocks of the same exercise (a bonus set
 * added after it) count as one exercise. An exercise is finished when all its sets are logged
 * or it was skipped (a skipped exercise put back is counted through its copy, at its new place).
 * `current` is the exercise of the next set, or `total` once everything is done.
 */
export function exerciseProgress(session: SessionState | null): ExerciseProgress {
	if (!session) return { done: 0, total: 0, current: 0, open: false };
	const groups: { finished: boolean; blockIds: string[] }[] = [];
	let lastExercise: string | null = null;
	for (const b of visibleBlocks(session)) {
		const finished = b.skipped || b.sets.length >= b.block.sets.length;
		const last = groups.at(-1);
		if (last && b.block.exerciseId === lastExercise) {
			last.finished &&= finished;
			last.blockIds.push(b.block.blockId);
		} else {
			groups.push({ finished, blockIds: [b.block.blockId] });
		}
		lastExercise = b.block.exerciseId;
	}
	const total = groups.length;
	const done = groups.filter((g) => g.finished).length;
	const pos = session.position?.blockId;
	const at = pos ? groups.findIndex((g) => g.blockIds.includes(pos)) : -1;
	if (session.free) return { done, total, current: at >= 0 ? at + 1 : total + 1, open: true };
	const current = at >= 0 ? at + 1 : total === 0 ? 0 : pos ? Math.min(done + 1, total) : total;
	return { done, total, current, open: false };
}

export type { MicPermission };
export type VoiceIndicator = 'off' | 'listening' | 'heard' | 'keyword' | 'unavailable';

/**
 * Dark-cockpit rule of the session header (vision v4 §5.1): the mic state shows only when it is
 * abnormal, i.e. the voice is enabled in the settings and the mic is refused, cut or in error.
 * "Later" and "not asked yet" are choices, not faults.
 */
export function micAlert(input: {
	voiceEnabled: boolean;
	mic: MicPermission;
	indicator: VoiceIndicator;
}): boolean {
	if (!input.voiceEnabled) return false;
	if (input.mic === 'denied') return true;
	if (input.mic !== 'granted') return false;
	return input.indicator === 'off' || input.indicator === 'unavailable';
}

/** The mic shown as listening in the header. The posed screens have their own footer. */
export function micShown(input: {
	voiceEnabled: boolean;
	mic: MicPermission;
	indicator: VoiceIndicator;
	posed: boolean;
}): boolean {
	if (input.posed || !input.voiceEnabled || input.mic !== 'granted') return false;
	return (
		input.indicator === 'listening' || input.indicator === 'heard' || input.indicator === 'keyword'
	);
}

const HEADER_STATES: Record<string, SessionStateName> = {
	pick: 'pick',
	set: 'set',
	rest: 'rest',
	hold_ready: 'hold',
	hold: 'hold',
	summary: 'summary'
};

/** State word of the header for a controller phase (a transition is a rest). */
export function headerState(phase: string): SessionStateName | undefined {
	return HEADER_STATES[phase];
}
