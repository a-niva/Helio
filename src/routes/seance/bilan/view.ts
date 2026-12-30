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

/** Record day = at least one record; otherwise sober, and « complète » only if nothing is left. */
export function bilanView(
	records: readonly RecordInfo[],
	sets: number,
	complete: boolean
): BilanView {
	if (records.length > 0) {
		return { variant: 'record', title: 'Bien joué', big: records.length, records: [...records] };
	}
	const title = complete ? 'Séance complète' : 'Séance terminée';
	return { variant: 'complete', title, big: sets, records: [] };
}

/** Count-up value at time t (ms) of a linear ramp 0 -> n over `duration`. */
export function countAt(n: number, t: number, duration: number): number {
	if (duration <= 0 || t >= duration) return n;
	return Math.max(0, Math.floor((n * t) / duration));
}
