import type { ExplanationDatum, ProgressionRung, Suggestion, SuggestionField } from '../../domain';
import { render, type Params } from '../explain';
import { ENGINE_VERSION } from '../version';
import { hash } from '../util';
import type { Target } from './types';

export interface SuggestionInput {
	exerciseId: string | null;
	sessionId: string | null;
	field: SuggestionField;
	value: unknown;
	previous: unknown;
	reasonKey: string;
	params: Params;
	data: ExplanationDatum[];
	confidence: 1 | 2 | 3 | 4 | 5;
	rung: ProgressionRung | null;
}

/** Ids are a content hash: the same context always yields the same ids. */
export function makeSuggestion(i: SuggestionInput): Suggestion {
	const reason = render(i.reasonKey, i.params);
	return {
		id:
			's' +
			hash(ENGINE_VERSION, i.exerciseId, i.sessionId, i.field, i.value, i.reasonKey, i.previous),
		exerciseId: i.exerciseId,
		sessionId: i.sessionId,
		field: i.field,
		value: i.value,
		previous: i.previous,
		reasonKey: i.reasonKey,
		reason,
		data: i.data.length ? i.data : [{ label: 'Historique', value: 'Aucune séance', note: null }],
		confidence: i.confidence,
		rung: i.rung,
		engineVersion: ENGINE_VERSION
	};
}

export function suggestionOfTarget(t: Target, sessionId: string): Suggestion {
	return makeSuggestion({
		exerciseId: t.exercise.id,
		sessionId,
		field: t.field,
		value: t.value,
		previous: t.previous,
		reasonKey: t.reasonKey,
		params: t.params,
		data: t.data,
		confidence: t.confidence,
		rung: t.rung
	});
}
