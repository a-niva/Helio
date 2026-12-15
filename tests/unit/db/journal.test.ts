import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createJournal, HelioDB, replaceAll, wipeAll } from '$lib/db';
import { makeLog, sampleNewEvents } from './fixtures';

let n = 0;
let db: HelioDB;
const mk = (ids?: () => string) => {
	let t = 100;
	let i = 0;
	return createJournal(db, { now: () => t++, newId: ids ?? (() => `id${i++}`) });
};

beforeEach(async () => {
	db = new HelioDB(`test-${n++}`);
	await db.open();
});

describe('journal', () => {
	it('adds id, at, v and keeps order', async () => {
		const j = mk();
		const a = await j.append({ type: 'CoachOverride', payload: { exerciseId: 'x', locked: true } });
		const rest = await j.appendMany(sampleNewEvents());
		expect(a).toMatchObject({ id: 'id0', at: 100, v: 1, type: 'CoachOverride' });
		const all = await j.allEvents();
		expect(all.map((e) => e.id)).toEqual([a.id, ...rest.map((e) => e.id)]);
		expect(all).toEqual([a, ...rest]);
		expect('seq' in all[0]).toBe(false);
	});

	it('uses crypto.randomUUID by default', async () => {
		const j = createJournal(db);
		const e = await j.append({ type: 'SessionAbandoned', payload: { sessionId: 's' } });
		expect(e.id).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('appendMany is atomic', async () => {
		let i = 0;
		const j = mk(() => (i++ === 2 ? 'id0' : `id${i - 1}`)); // third event reuses the first id
		await expect(j.appendMany(sampleNewEvents().slice(0, 4))).rejects.toThrow();
		expect(await j.allEvents()).toEqual([]);
	});

	it('eventsOfSession filters by payload.sessionId', async () => {
		const j = mk();
		await j.appendMany(sampleNewEvents());
		const s1 = await j.eventsOfSession('s1');
		expect(s1.length).toBeGreaterThan(3);
		expect(s1.every((e) => (e.payload as { sessionId?: string }).sessionId === 's1')).toBe(true);
		expect(await j.eventsOfSession('nope')).toEqual([]);
	});

	it('writes a set in < 10 ms on average', async () => {
		const j = createJournal(db);
		const set = sampleNewEvents().find((e) => e.type === 'SetLogged')!;
		const t0 = performance.now();
		for (let i = 0; i < 100; i++) await j.append(set);
		expect((performance.now() - t0) / 100).toBeLessThan(10);
	});

	it('liveEvents emits on change', async () => {
		const j = mk();
		const seen: number[] = [];
		const sub = j.liveEvents().subscribe((es) => seen.push(es.length));
		await new Promise((r) => setTimeout(r, 50));
		await j.append({ type: 'SessionAbandoned', payload: { sessionId: 's' } });
		await new Promise((r) => setTimeout(r, 50));
		sub.unsubscribe();
		expect(seen[0]).toBe(0);
		expect(seen.at(-1)).toBe(1);
	});

	it('wipeAll and replaceAll', async () => {
		const j = mk();
		await j.appendMany(sampleNewEvents());
		const log = makeLog(sampleNewEvents().slice(0, 3));
		await replaceAll(log, db);
		expect(await j.allEvents()).toEqual(log);
		await expect(replaceAll([log[0], log[0]], db)).rejects.toThrow();
		expect(await j.allEvents()).toEqual(log); // rolled back
		await wipeAll(db);
		expect(await j.allEvents()).toEqual([]);
	});
});
