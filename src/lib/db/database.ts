import Dexie, { type Table } from 'dexie';
import type { HelioEvent } from '$lib/domain';

/** Stored row: the event plus its auto-increment journal position. */
export type StoredEvent = HelioEvent & { seq?: number };

export class HelioDB extends Dexie {
	events!: Table<StoredEvent, number>;

	constructor(name = 'helio') {
		super(name);
		this.version(1).stores({
			events: '++seq, &id, type, at, payload.sessionId'
		});
	}
}

export const db = new HelioDB();

export function toEvent(row: StoredEvent): HelioEvent {
	const { seq: _seq, ...event } = row;
	void _seq;
	return event as HelioEvent;
}

/** Erase the whole journal ("Tout effacer"). */
export async function wipeAll(database: HelioDB = db): Promise<void> {
	await database.transaction('rw', database.events, () => database.events.clear());
}

/** Replace the whole journal (backup import). All-or-nothing. */
export async function replaceAll(
	events: readonly HelioEvent[],
	database: HelioDB = db
): Promise<void> {
	await database.transaction('rw', database.events, async () => {
		await database.events.clear();
		for (const e of events) await database.events.add({ ...e });
	});
}
