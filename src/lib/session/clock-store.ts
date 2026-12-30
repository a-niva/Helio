/* Clock adjustments of the running session, kept across a reload (Android may kill the page). */

export interface SessionClock {
	pausedTotalMs: number;
	restShift: { setId: string; ms: number };
	/** Start of the pause in progress, or null. */
	pausedAt: number | null;
	/** Last time a pause or an absence was taken off the clock (0 = never). */
	adjustedAt: number;
}

export interface ClockStore {
	read(sessionId: string): SessionClock | null;
	write(sessionId: string, clock: SessionClock): void;
	clear(): void;
}

type ClockStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'helio.session.clock';

/** One session runs at a time, so a single entry tagged with its id is enough. */
export function createClockStore(storage: () => ClockStorage = () => localStorage): ClockStore {
	return {
		read(sessionId) {
			try {
				const v = JSON.parse(storage().getItem(KEY) ?? 'null');
				if (
					v?.sessionId !== sessionId ||
					!Number.isFinite(v.pausedTotalMs) ||
					!Number.isFinite(v.restShift?.ms) ||
					!Number.isFinite(v.adjustedAt) ||
					!(v.pausedAt === null || Number.isFinite(v.pausedAt))
				)
					return null;
				const { pausedTotalMs, restShift, pausedAt, adjustedAt } = v as SessionClock;
				return { pausedTotalMs, restShift, pausedAt, adjustedAt };
			} catch {
				return null;
			}
		},
		write(sessionId, clock) {
			try {
				storage().setItem(KEY, JSON.stringify({ sessionId, ...clock }));
			} catch {
				// storage unavailable: the adjustments only live in memory
			}
		},
		clear() {
			try {
				storage().removeItem(KEY);
			} catch {
				// nothing stored
			}
		}
	};
}
