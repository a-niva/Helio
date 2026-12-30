import { liveQuery, type Observable } from 'dexie';
import { EVENT_SCHEMA_VERSION, type HelioEvent, type NewEvent } from '$lib/domain';
import type { NewSetCadence } from '$lib/domain/ext-l9';
import { placePastSessions } from '$lib/past/order';
import { groupWorkouts } from './views/workouts';
import { db, toEvent, type HelioDB } from './database';

export interface JournalOptions {
	now?: () => number;
	newId?: () => string;
}

/**
 * An event to append; `id` presets the event id (to link an extension event written with it),
 * `at` backdates it (sessions recorded after the fact).
 */
export type AppendInput = (NewEvent | NewSetCadence) & { id?: string; at?: number };

export interface Journal {
	append<T extends AppendInput>(e: T): Promise<HelioEvent & { type: T['type'] }>;
	/** The result may hold `SetCadence` events, which the frozen HelioEvent union does not list. */
	appendMany(es: readonly AppendInput[]): Promise<HelioEvent[]>;
	/** The journal as the app reads it: sessions grouped by 3 h slot. */
	allEvents(): Promise<HelioEvent[]>;
	/** Same, ungrouped: for whoever appends and regroups itself. */
	rawEvents(): Promise<HelioEvent[]>;
	eventsOfSession(sessionId: string): Promise<HelioEvent[]>;
	liveEvents(): Observable<HelioEvent[]>;
}

export function createJournal(database: HelioDB, opts: JournalOptions = {}): Journal {
	const now = opts.now ?? Date.now;
	const newId = opts.newId ?? (() => crypto.randomUUID());

	const complete = (e: AppendInput): HelioEvent =>
		({
			id: e.id ?? newId(),
			at: e.at ?? now(),
			v: EVENT_SCHEMA_VERSION,
			type: e.type,
			payload: e.payload
		}) as HelioEvent;

	async function appendMany(es: readonly AppendInput[]): Promise<HelioEvent[]> {
		const full = es.map(complete);
		await database.transaction('rw', database.events, async () => {
			for (const e of full) await database.events.add({ ...e });
		});
		return full;
	}

	async function rawEvents(): Promise<HelioEvent[]> {
		return placePastSessions((await database.events.orderBy('seq').toArray()).map(toEvent));
	}

	async function allEvents(): Promise<HelioEvent[]> {
		return groupWorkouts(await rawEvents(), now());
	}

	return {
		async append(e) {
			const [full] = await appendMany([e]);
			return full as never;
		},
		appendMany,
		allEvents,
		rawEvents,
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
