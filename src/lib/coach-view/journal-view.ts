import type { Equipment, HelioEvent, NewEvent, Suggestion } from '$lib/domain';
import { fieldValue } from './format';
import type { ResolveOutcome } from './why';

export type EntryStatus = 'shown' | ResolveOutcome | 'locked' | 'unlocked';

export interface JournalEntry {
	key: string;
	at: number;
	kind: 'suggestion' | 'override';
	exerciseId: string | null;
	/** Exercise name, or the field for a suggestion that has no exercise. */
	title: string;
	status: EntryStatus;
	/** « Proposé », « Accepté »… */
	label: string;
	/** Value with its unit (and the one it replaces). */
	detail: string;
	/** Row sub-line (S14): the decision and its state, « Charge 22 kg · acceptée ». */
	sub: string;
	/** The event that reverses this line, with the button text. */
	undo: { label: string; event: NewEvent } | null;
}

export const STATUS_LABEL: Record<EntryStatus, string> = {
	shown: 'Proposé',
	accepted: 'Accepté',
	modified: 'Modifié par toi',
	refused: 'Ancienne valeur gardée',
	locked: 'Ne plus ajuster',
	unlocked: 'Ajustements rétablis'
};

const STATE_SUB: Record<EntryStatus, string> = {
	shown: 'proposée',
	accepted: 'acceptée',
	modified: 'modifiée par toi',
	refused: 'ancienne valeur gardée',
	locked: 'ne plus ajuster',
	unlocked: 'ajustements rétablis'
};

const SUB_FIELD: Partial<Record<Suggestion['field'], string>> = {
	load: 'Charge',
	reps: 'Reps',
	hold: 'Durée',
	sets: 'Séries',
	rest: 'Repos'
};

const FIELD_NAME: Record<Suggestion['field'], string> = {
	load: 'Charge',
	reps: 'Répétitions',
	hold: 'Durée',
	sets: 'Séries',
	rest: 'Repos',
	tempo: 'Tempo',
	variant: 'Variante',
	deload: 'Allègement',
	frequency: 'Fréquence'
};

/** Coach journal (S14): suggestions and their outcomes, « Ne plus ajuster » switches, newest first. */
export function coachJournal(
	events: readonly HelioEvent[],
	equipment: Equipment,
	nameOf: (exerciseId: string) => string
): JournalEntry[] {
	const shown = new Map<string, { at: number; s: Suggestion }>();
	const resolved = new Map<string, { outcome: ResolveOutcome; value: unknown }>();
	const overrides: { at: number; id: string; exerciseId: string; locked: boolean }[] = [];
	const lastOverride = new Map<string, string>();
	for (const e of events) {
		if (e.type === 'SuggestionShown') {
			const prev = shown.get(e.payload.suggestion.id);
			shown.set(e.payload.suggestion.id, { at: prev?.at ?? e.at, s: e.payload.suggestion });
		} else if (e.type === 'SuggestionResolved')
			resolved.set(e.payload.suggestionId, {
				outcome: e.payload.outcome,
				value: e.payload.finalValue
			});
		else if (e.type === 'CoachOverride') {
			overrides.push({ at: e.at, id: e.id, ...e.payload });
			lastOverride.set(e.payload.exerciseId, e.id);
		}
	}

	const out: JournalEntry[] = [];
	for (const [id, { at, s }] of shown) {
		const r = resolved.get(id);
		const status: EntryStatus = r ? r.outcome : 'shown';
		const value = fieldValue(s.field, s.value, equipment, nameOf);
		const previous = fieldValue(s.field, s.previous, equipment, nameOf);
		const final =
			r && r.outcome !== 'accepted' ? fieldValue(s.field, r.value, equipment, nameOf) : null;
		const bits = [value ?? FIELD_NAME[s.field]];
		if (previous && previous !== value) bits.push(`avant ${previous}`);
		if (final && final !== value) bits.push(`choisi ${final}`);
		const shownValue = status === 'modified' && final ? final : value;
		const decision = [SUB_FIELD[s.field], shownValue].filter(Boolean).join(' ');
		let undo: JournalEntry['undo'] = null;
		if (r?.outcome === 'accepted' && s.previous !== null && s.previous !== undefined)
			undo = {
				label: previous ? `Remettre ${previous}` : 'Remettre avant',
				event: {
					type: 'SuggestionResolved',
					payload: { suggestionId: id, outcome: 'refused', finalValue: s.previous }
				}
			};
		else if (r && r.outcome !== 'accepted')
			undo = {
				label: value ? `Appliquer ${value}` : 'Appliquer',
				event: {
					type: 'SuggestionResolved',
					payload: { suggestionId: id, outcome: 'accepted', finalValue: s.value }
				}
			};
		out.push({
			key: `s-${id}`,
			at,
			kind: 'suggestion',
			exerciseId: s.exerciseId,
			title: s.exerciseId ? nameOf(s.exerciseId) : FIELD_NAME[s.field],
			status,
			label: STATUS_LABEL[status],
			detail: bits.join(' · '),
			sub: decision ? `${decision} · ${STATE_SUB[status]}` : STATE_SUB[status],
			undo
		});
	}
	for (const o of overrides) {
		const latest = lastOverride.get(o.exerciseId) === o.id;
		out.push({
			key: `o-${o.id}`,
			at: o.at,
			kind: 'override',
			exerciseId: o.exerciseId,
			title: nameOf(o.exerciseId),
			status: o.locked ? 'locked' : 'unlocked',
			label: STATUS_LABEL[o.locked ? 'locked' : 'unlocked'],
			detail: '',
			sub: STATE_SUB[o.locked ? 'locked' : 'unlocked'],
			undo: latest
				? {
						label: o.locked ? 'Rétablir' : 'Ne plus ajuster',
						event: {
							type: 'CoachOverride',
							payload: { exerciseId: o.exerciseId, locked: !o.locked }
						}
					}
				: null
		});
	}
	return out.sort((a, b) => b.at - a.at || (a.key < b.key ? -1 : 1));
}
