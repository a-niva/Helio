import type { HelioEvent } from '$lib/domain';
import { effectiveSets } from './sets';
import type { SessionStatus } from './session';

/** A free session counts as a session of the week from this many sets (half a short session). */
export const FREE_SESSION_MIN_SETS = 6;

export interface SessionTally {
	sessionId: string;
	name: string;
	startedAt: number;
	endedAt: number | null;
	status: SessionStatus;
	free: boolean;
	/** Sets still in the journal: corrections applied, undone sets removed. */
	sets: number;
}

/** Every started session, in journal order: the one place that says what a session is worth. */
export function sessionTallies(events: readonly HelioEvent[]): SessionTally[] {
	const byId = new Map<string, SessionTally>();
	for (const e of events) {
		if (e.type === 'SessionStarted') {
			const { sessionId, plan } = e.payload;
			if (!byId.has(sessionId))
				byId.set(sessionId, {
					sessionId,
					name: plan.name,
					startedAt: e.at,
					endedAt: null,
					status: 'running',
					free: plan.blocks.length === 0,
					sets: 0
				});
		} else if (e.type === 'SessionEnded' || e.type === 'SessionAbandoned') {
			const t = byId.get(e.payload.sessionId);
			if (!t) continue;
			t.status = e.type === 'SessionEnded' ? 'ended' : 'abandoned';
			t.endedAt = e.at;
		}
	}
	for (const s of effectiveSets(events)) {
		const t = byId.get(s.sessionId);
		if (t) t.sets++;
	}
	return [...byId.values()];
}

export function countsAsSession(t: SessionTally): boolean {
	return t.status !== 'abandoned' && t.sets >= (t.free ? FREE_SESSION_MIN_SETS : 1);
}

/** Real work, but too little to stand for a session of the week. */
export function isShortSession(t: SessionTally): boolean {
	return t.status !== 'abandoned' && t.sets > 0 && !countsAsSession(t);
}

/** Sessions whose sets must not be counted as a session by set-based views (rhythm, recap). */
export function uncountedSessionIds(events: readonly HelioEvent[]): Set<string> {
	return new Set(
		sessionTallies(events)
			.filter((t) => t.sets > 0 && !countsAsSession(t))
			.map((t) => t.sessionId)
	);
}
