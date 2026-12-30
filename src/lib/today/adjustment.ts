/* What a free session changed in the next proposal: the coach adapts, this says so. */
import { exerciseById } from '$lib/catalog';
import { sessionTallies } from '$lib/db';
import type { HelioEvent, SessionPlan } from '$lib/domain';

/** Older free sessions are no longer news. */
export const ADJUSTMENT_WINDOW_MS = 48 * 3_600_000;

const PREFIX = 'Après ta séance libre\u00a0: ';

/** Id of the latest session when it is a recent free one with real work, else null. */
export function recentFreeSession(events: readonly HelioEvent[], now: number): string | null {
	const last = sessionTallies(events)
		.filter((t) => t.status !== 'abandoned' && t.sets > 0)
		.at(-1);
	if (!last || !last.free || last.status !== 'ended') return null;
	return now - last.startedAt <= ADJUSTMENT_WINDOW_MS ? last.sessionId : null;
}

/** The journal as if that session never happened. */
export function withoutSession(events: readonly HelioEvent[], sessionId: string): HelioEvent[] {
	return events.filter((e) => (e.payload as { sessionId?: string }).sessionId !== sessionId);
}

const name = (id: string) => exerciseById(id)?.name ?? 'un autre exercice';
const setCount = (p: SessionPlan) => p.blocks.reduce((n, b) => n + b.sets.length, 0);

export function planDiffText(before: SessionPlan, after: SessionPlan): string {
	const had = new Set(before.blocks.map((b) => b.exerciseId));
	const has = new Set(after.blocks.map((b) => b.exerciseId));
	const added = [...has].filter((id) => !had.has(id));
	const removed = [...had].filter((id) => !has.has(id));
	if (added.length && removed.length)
		return `${PREFIX}${name(added[0])} remplace ${name(removed[0])}.`;
	const diff = setCount(after) - setCount(before);
	if (diff !== 0) {
		const n = Math.abs(diff);
		return `${PREFIX}${n}\u00a0${n > 1 ? 'séries' : 'série'} de ${diff < 0 ? 'moins' : 'plus'} à venir.`;
	}
	return `${PREFIX}la suite ne change pas.`;
}
