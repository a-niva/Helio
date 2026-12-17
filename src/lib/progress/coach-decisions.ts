import { exerciseById } from '$lib/catalog';
import { coachJournal } from '$lib/coach-view';
import type { Equipment, HelioEvent } from '$lib/domain';
import { startOfDay } from './calendar';

const OUTCOME = { accepted: 'accepté', modified: 'modifié', refused: 'refusé' } as const;

/**
 * Decisions taken on one exercise, by local day: « Coach : 22 kg (accepté) ». The most recent
 * resolved suggestion of the day wins; open proposals and « Ne plus ajuster » switches are skipped.
 */
export function coachDecisionsByDay(
	events: readonly HelioEvent[],
	equipment: Equipment,
	exerciseId: string
): Map<number, string> {
	const out = new Map<number, string>();
	const entries = coachJournal(events, equipment, (id) => exerciseById(id)?.name ?? id);
	// the journal is newest first: the first entry met for a day is the one kept
	for (const e of entries) {
		if (e.kind !== 'suggestion' || e.exerciseId !== exerciseId) continue;
		if (e.status !== 'accepted' && e.status !== 'modified' && e.status !== 'refused') continue;
		const day = startOfDay(e.at);
		if (out.has(day)) continue;
		const short = e.detail.split(' · ')[0] || e.title;
		out.set(day, `Coach\u00a0: ${short} (${OUTCOME[e.status]})`);
	}
	return out;
}
