import { coachEngine } from '$lib/coach';
import type { CoachContext, Suggestion } from '$lib/domain';
import { findShown } from './why';

/**
 * The suggestion behind a planned value during a session: the one written at the start, or one of
 * the in-session corrections (those are recomputed from the journal, never written).
 */
export function liveSuggestion(
	ctx: CoachContext,
	id: string | null,
	sessionId: string | null,
	lastSetEventId: string | null
): Suggestion | null {
	if (!id) return null;
	const shown = findShown(ctx.events, id);
	if (shown || !sessionId || !lastSetEventId) return shown;
	return (
		coachEngine.adjustAfterSet(ctx, sessionId, lastSetEventId).find((a) => a.suggestion.id === id)
			?.suggestion ?? null
	);
}
