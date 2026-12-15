import { RETURN_GAP_DAYS } from '$lib/coach/env';
import type { HelioEvent } from '$lib/domain';

const DAY_MS = 86_400_000;

export const SEEN_KEY = 'helio.reprise';

/** Time of the last logged set, or null when the journal has none. */
export function lastSetAt(events: readonly HelioEvent[]): number | null {
	let t: number | null = null;
	for (const e of events) if (e.type === 'SetLogged' && (t === null || e.at > t)) t = e.at;
	return t;
}

/**
 * S21 is due once per return: after RETURN_GAP_DAYS without a set, until the user has seen it
 * for that very last set (`seenFor`). No count of absent days.
 */
export function repriseDue(
	events: readonly HelioEvent[],
	now: number,
	seenFor: number | null
): { due: boolean; lastAt: number | null } {
	const lastAt = lastSetAt(events);
	if (lastAt === null) return { due: false, lastAt };
	const away = now - lastAt >= RETURN_GAP_DAYS * DAY_MS;
	return { due: away && seenFor !== lastAt, lastAt };
}

export function readSeen(): number | null {
	try {
		const v = Number(localStorage.getItem(SEEN_KEY));
		return Number.isFinite(v) && v > 0 ? v : null;
	} catch {
		return null;
	}
}

export function markSeen(lastAt: number): void {
	try {
		localStorage.setItem(SEEN_KEY, String(lastAt));
	} catch {
		/* storage unavailable: the screen may show again, which is harmless */
	}
}
