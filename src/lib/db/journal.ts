import { liveQuery, type Observable } from 'dexie';
import { EVENT_SCHEMA_VERSION, type HelioEvent, type NewEvent } from '$lib/domain';
import { db, toEvent, type HelioDB } from './database';

export interface JournalOptions {
	now?: () => number;
	newId?: () => string;
}

export interface Journal {
	append<T extends NewEvent>(e: T): Promise<HelioEvent & { type: T['type'] }>;
	appendMany(es: readonly NewEvent[]): Promise<HelioEvent[]>;
	allEvents(): Promise<HelioEvent[]>;
	eventsOfSession(sessionId: string): Promise<HelioEvent[]>;
	liveEvents(): Observable<HelioEvent[]>;
}

export function createJournal(database: HelioDB, opts: JournalOptions = {}): Journal {
	const now = opts.now ?? Date.now;
	const newId = opts.newId ?? (() => crypto.randomUUID());

	const complete = (e: NewEvent): HelioEvent =>
		({
			id: newId(),
			at: now(),
			v: EVENT_SCHEMA_VERSION,
			type: e.type,
			payload: e.payload
		}) as HelioEvent;

	async function appendMany(es: readonly NewEvent[]): Promise<HelioEvent[]> {
		const full = es.map(complete);
		await database.transaction('rw', database.events, async () => {
			for (const e of full) await database.events.add({ ...e });
		});
		return full;
	}

	async function allEvents(): Promise<HelioEvent[]> {
		return (await database.events.orderBy('seq').toArray()).map(toEvent);
	}

	return {
		async append(e) {
			const [full] = await appendMany([e]);
			return full as never;
		},
		appendMany,
		allEvents,
		async eventsOfSession(sessionId) {
			const rows = await database.events.where('payload.sessionId').equals(sessionId).toArray();
			return rows.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0)).map(toEvent);
		},
		liveEvents: () => liveQuery(allEvents)
	};
}

const defaultJournal = createJournal(db);

export const append = defaultJournal.append;
export const appendMany = defaultJournal.appendMany;
export const allEvents = defaultJournal.allEvents;
export const eventsOfSession = defaultJournal.eventsOfSession;
export const liveEvents = defaultJournal.liveEvents;
