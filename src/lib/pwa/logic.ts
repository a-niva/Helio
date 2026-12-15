import { currentSession } from '$lib/db/views/session';
import type { HelioEvent } from '$lib/domain/events';

/** A new version may only be offered outside a session: not on /seance, and no session running in the journal. */
export function canOfferUpdate(pathname: string, events: readonly HelioEvent[]): boolean {
	if (pathname === '/seance' || pathname.startsWith('/seance/')) return false;
	return currentSession(events) === null;
}

/** Persistent storage is requested once, after the first finished session. */
export function shouldRequestPersist(
	events: readonly HelioEvent[],
	alreadyAsked: boolean
): boolean {
	return !alreadyAsked && events.some((e) => e.type === 'SessionEnded');
}

export const UPDATE_TEXT = {
	text: 'Nouvelle version prête.',
	action: 'Mettre à jour'
} as const;
