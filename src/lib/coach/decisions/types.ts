import type {
	Exercise,
	ExplanationDatum,
	Load,
	ProgressionRung,
	SuggestionField,
	Tempo,
	ValueSource
} from '../../domain';
import type { StrengthFilter } from '../estimators/model';
import type { Params } from '../explain';

/** Where a new exercise starts from when it has no history of its own. */
export interface Seed {
	e1rm?: number;
	capacityReps?: number;
	holdS?: number;
	/** Model state transferred to the new exercise (difficulty ratio applied, uncertainty widened). */
	filter?: StrengthFilter;
	loadKind: Exercise['loadKind'];
	/** How the measured exercise is done, to convert its loads to another implement. */
	unilateral?: boolean;
	pattern?: Exercise['pattern'];
	/** Label of the exercise the estimate comes from (for the explanation). */
	from: string;
	/** Multiplier applied to the seed (0.9 = 10 % of caution). */
	factor: number;
}

export interface Target {
	exercise: Exercise;
	load: Load;
	repsMin: number | null;
	repsMax: number | null;
	plannedReps: number | null;
	/** Reps set by set (intra-session fatigue); falls back to `plannedReps`. */
	repsBySet?: number[];
	holdS: number | null;
	tempo: Tempo;
	rirTarget: number;
	rung: ProgressionRung;
	field: SuggestionField;
	value: unknown;
	previous: unknown;
	reasonKey: string;
	params: Params;
	data: ExplanationDatum[];
	confidence: 1 | 2 | 3 | 4 | 5;
	source: ValueSource;
	/** No suggestion object is emitted (logbook mode or locked exercise). */
	quiet: boolean;
	/** Inputs of the guards. */
	lastLoad: Load | null;
	lastFailed: boolean;
	/** Equipment-level facts for the explanation. */
	atMax: boolean;
}
