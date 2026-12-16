import type { RecordInfo } from '$lib/session/view';

export type BilanVariant = 'record' | 'complete';

export interface BilanView {
	variant: BilanVariant;
	title: string;
	/** The giant number: records on a record day, sets otherwise. */
	big: number;
	/** The records to list (empty for "complete"). */
	records: RecordInfo[];
}

/** Record day = at least one record; otherwise a sober "complete session". */
export function bilanView(records: readonly RecordInfo[], sets: number): BilanView {
	if (records.length > 0) {
		return { variant: 'record', title: 'Bien joué', big: records.length, records: [...records] };
	}
	return { variant: 'complete', title: 'Séance complète', big: sets, records: [] };
}

/** Count-up value at time t (ms) of a linear ramp 0 -> n over `duration`. */
export function countAt(n: number, t: number, duration: number): number {
	if (duration <= 0 || t >= duration) return n;
	return Math.max(0, Math.floor((n * t) / duration));
}
