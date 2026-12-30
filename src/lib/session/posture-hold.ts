import { isHandPicked } from './blocks';

export interface SetupHoldInput {
	phase: 'idle' | 'set' | 'rest' | 'hold_ready' | 'hold' | 'pick' | 'summary';
	blockId: string | null;
	exerciseId: string | null;
	/** Exercises with at least one set logged in this session. */
	doneExerciseIds: readonly string[];
	/** Reps counted so far in the current set; null = none. */
	count: number | null;
	/** « Commencer » was tapped for this block. */
	confirmed?: boolean;
	/** Every exercise waits for « Commencer », not only those picked by hand. */
	always?: boolean;
	/** Unilateral: the left side is already done. */
	sideStarted: boolean;
}

/**
 * The first set of an exercise is being set up (load, reps not confirmed yet): the big counter waits
 * for « Commencer ». Counting aloud releases it.
 */
export function setupHold(i: SetupHoldInput): boolean {
	return (
		i.phase === 'set' &&
		i.blockId !== null &&
		(i.always || isHandPicked(i.blockId)) &&
		i.exerciseId !== null &&
		i.count === null &&
		!i.sideStarted &&
		!i.confirmed &&
		!i.doneExerciseIds.includes(i.exerciseId)
	);
}
