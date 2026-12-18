/** L9 extension: the optional `SetCadence` journal event (the frozen HelioEvent union does not carry it). */

export const SET_CADENCE_TYPE = 'SetCadence';

export interface SetCadencePayload {
	/** Id of the SetLogged event this cadence belongs to. */
	setEventId: string;
	/** Time of each rep, 1 to n, in ms since the first counted rep. A filled rep repeats the step that revealed it. */
	repOffsetsMs: number[];
	/** Rep numbers (1-based) that the counter filled in after a missed word. */
	filled: number[];
}

export interface SetCadence {
	id: string;
	at: number;
	v: 1;
	type: typeof SET_CADENCE_TYPE;
	payload: SetCadencePayload;
}

/** Payload-only input for the journal. */
export interface NewSetCadence {
	type: typeof SET_CADENCE_TYPE;
	payload: SetCadencePayload;
}

export function isSetCadence(e: { type: string }): e is SetCadence {
	return e.type === SET_CADENCE_TYPE;
}
