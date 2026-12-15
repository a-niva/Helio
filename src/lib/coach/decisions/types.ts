import type {
	Exercise,
	ExplanationDatum,
	Load,
	ProgressionRung,
	SuggestionField,
	Tempo,
	ValueSource
} from '../../domain';
import type { Params } from '../explain';

/** Where a new exercise starts from when it has no history of its own. */
export interface Seed {
	e1rm?: number;
	capacityReps?: number;
	holdS?: number;
	loadKind: Exercise['loadKind'];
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
