import type { HelioEvent } from '$lib/domain';
import { PAST_PREFIX } from './ids';

function pastId(e: HelioEvent): string | null {
	const id = (e.payload as { sessionId?: unknown }).sessionId;
	return typeof id === 'string' && id.startsWith(PAST_PREFIX) ? id : null;
}

/** [start, end] positions of the closed sessions among the regular events. */
function closedSpans(regular: readonly HelioEvent[]): [number, number][] {
	const open = new Map<string, number>();
	const out: [number, number][] = [];
	regular.forEach((e, i) => {
		if (e.type === 'SessionStarted') open.set(e.payload.sessionId, i);
		else if (e.type === 'SessionEnded' || e.type === 'SessionAbandoned') {
			const from = open.get(e.payload.sessionId);
			if (from !== undefined) out.push([from, i]);
		}
	});
	return out;
}

/**
 * Journal entry order, except that each past session moves back, as one block, to its date.
 * The other events keep their order. A block never moves later than where it was entered, so
 * the corrections and undos written afterwards still follow their sets.
 */
export function placePastSessions(events: HelioEvent[]): HelioEvent[] {
	const regular: HelioEvent[] = [];
	const groups = new Map<string, { events: HelioEvent[]; entry: number }>();
	for (const e of events) {
		const id = pastId(e);
		if (!id) {
			regular.push(e);
			continue;
		}
		let g = groups.get(id);
		if (!g) groups.set(id, (g = { events: [], entry: regular.length }));
		g.events.push(e);
	}
	if (groups.size === 0) return events;

	const spans = closedSpans(regular).sort((a, b) => b[0] - a[0]);
	const placed = [...groups.values()].map((g) => {
		const t = g.events[0].at;
		let pos = g.entry;
		while (pos > 0 && regular[pos - 1].at > t) pos--;
		for (const [from, to] of spans) if (from < pos && pos <= to) pos = from;
		return { pos, t, events: g.events };
	});
	placed.sort((a, b) => a.pos - b.pos || a.t - b.t);

	const out: HelioEvent[] = [];
	let next = 0;
	for (let i = 0; i <= regular.length; i++) {
		while (next < placed.length && placed[next].pos === i) out.push(...placed[next++].events);
		if (i < regular.length) out.push(regular[i]);
	}
	return out;
}
