import type { HelioEvent, SetChannel, SetResult } from '$lib/domain';

export interface EffectiveSet {
	/** Id of the originating SetLogged event. */
	eventId: string;
	at: number;
	sessionId: string;
	blockId: string;
	exerciseId: string;
	setIndex: number;
	result: SetResult;
	/** Channel of the original SetLogged. */
	channel: SetChannel;
	corrected: boolean;
}

/** Logged sets with corrections applied and undone sets removed, in journal order. */
export function effectiveSets(events: readonly HelioEvent[]): EffectiveSet[] {
	const byId = new Map<string, EffectiveSet>();
	for (const e of events) {
		if (e.type === 'SetLogged') {
			const p = e.payload;
			byId.set(e.id, {
				eventId: e.id,
				at: e.at,
				sessionId: p.sessionId,
				blockId: p.blockId,
				exerciseId: p.exerciseId,
				setIndex: p.setIndex,
				result: p.result,
				channel: p.channel,
				corrected: false
			});
		} else if (e.type === 'SetCorrected') {
			const s = byId.get(e.payload.setEventId);
			if (s) {
				s.result = { ...s.result, ...e.payload.patch };
				s.corrected = true;
			}
		} else if (e.type === 'SetUndone') {
			byId.delete(e.payload.setEventId);
		}
	}
	return [...byId.values()];
}
