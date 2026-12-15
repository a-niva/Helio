import type {
	Equipment,
	ExplanationDatum,
	ProgressionRung,
	HelioEvent,
	Suggestion,
	NewEvent
} from '$lib/domain';
import { fieldValue } from './format';

export const MAX_REASON_WORDS = 25;

/** Rungs of the progression ladder when load cannot rise (E11-01), in order. */
export const LADDER_RUNGS: readonly ProgressionRung[] = [
	'reps',
	'tempo',
	'pause',
	'variant',
	'unilateral'
];

const RUNG_LABEL: Record<ProgressionRung, string> = {
	load: 'Charge',
	reps: 'Reps',
	tempo: 'Tempo',
	pause: 'Pause',
	variant: 'Variante',
	unilateral: 'Un côté'
};

export interface LadderCell {
	rung: ProgressionRung;
	label: string;
	current: boolean;
}

export interface WhyView {
	field: Suggestion['field'];
	/** The suggested value, with its unit. */
	value: string;
	/** The value it replaces, when there is one. */
	previous: string | null;
	reason: string;
	ladder: LadderCell[] | null;
	data: ExplanationDatum[];
	confidence: 1 | 2 | 3 | 4 | 5;
}

/** First `max` words of a sentence, kept whole when it is short enough. */
export function clampWords(text: string, max = MAX_REASON_WORDS): string {
	const words = text.trim().split(/\s+/);
	return words.length <= max ? text.trim() : `${words.slice(0, max).join(' ')}…`;
}

/** The ladder is for the rungs after « load »: shown only while one of them is in use. */
export function ladderCells(rung: ProgressionRung | null): LadderCell[] | null {
	if (!rung || rung === 'load') return null;
	return LADDER_RUNGS.map((r) => ({ rung: r, label: RUNG_LABEL[r], current: r === rung }));
}

export function buildWhy(
	s: Suggestion,
	equipment: Equipment,
	nameOf?: (id: string) => string
): WhyView {
	return {
		field: s.field,
		value: fieldValue(s.field, s.value, equipment, nameOf) ?? '',
		previous: fieldValue(s.field, s.previous, equipment, nameOf),
		reason: clampWords(s.reason),
		ladder: ladderCells(s.rung),
		data: s.data,
		confidence: s.confidence
	};
}

export type ResolveOutcome = 'accepted' | 'modified' | 'refused';

/** Journal events of a resolution; `shown` is true when the suggestion is already in the journal. */
export function resolveEvents(
	s: Suggestion,
	outcome: ResolveOutcome,
	finalValue: unknown,
	shown: boolean
): NewEvent[] {
	const out: NewEvent[] = [];
	if (!shown) out.push({ type: 'SuggestionShown', payload: { suggestion: s } });
	out.push({
		type: 'SuggestionResolved',
		payload: { suggestionId: s.id, outcome, finalValue }
	});
	return out;
}

export function overrideEvent(exerciseId: string, locked: boolean): NewEvent {
	return { type: 'CoachOverride', payload: { exerciseId, locked } };
}

/** Latest `SuggestionShown` with this id. */
export function findShown(events: readonly HelioEvent[], id: string): Suggestion | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type === 'SuggestionShown' && e.payload.suggestion.id === id) return e.payload.suggestion;
	}
	return null;
}
