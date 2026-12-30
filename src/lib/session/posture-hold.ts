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
	/** Unilateral: the left side is already done. */
	sideStarted: boolean;
}

/** Exercises added by hand (free session, « + Exercice ») get `x<n>` block ids. */
const HAND_PICKED = /(^|~)x\d+/;

/**
 * The first set of a hand-picked exercise is being set up (load, reps were never shown): a phone
 * lying still must not swap that screen for the posed counter. Counting aloud releases it.
 */
export function setupHold(i: SetupHoldInput): boolean {
	return (
		i.phase === 'set' &&
		i.blockId !== null &&
		HAND_PICKED.test(i.blockId) &&
		i.exerciseId !== null &&
		i.count === null &&
		!i.sideStarted &&
		!i.confirmed &&
		!i.doneExerciseIds.includes(i.exerciseId)
	);
}
