import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createJournal, HelioDB, replaceAll, type Journal } from '$lib/db';
import { currentSession, effectiveSets, lastPerformance } from '$lib/db/views';
import { exportBackup, readBackup } from '$lib/backup';
import { buildPastSession, type PastExercise } from '$lib/past/build';
import type { HelioEvent } from '$lib/domain';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

let n = 0;
let db: HelioDB;
let clock = at(20, 12);
let j: Journal;

beforeEach(async () => {
	db = new HelioDB(`past-${n++}`);
	await db.open();
	clock = at(20, 12);
	j = createJournal(db, { now: () => clock });
});

const bench = (reps: number): PastExercise => ({
	exerciseId: 'dumbbell-bench-press',
	mode: 'load_reps',
	restS: 90,
	rung: 'load',
	sets: [{ load: { kind: 'implement', kg: 12, count: 2 }, reps, holdS: null }]
});

const past = (id: string, day: string, reps = 10) =>
	j.appendMany(buildPastSession({ sessionId: id, day, now: clock, exercises: [bench(reps)] }));

async function regular(id: string, t: number, close = true) {
	clock = t;
	await j.append({
		type: 'SessionStarted',
		payload: {
			sessionId: id,
			readiness: null,
			plan: { sessionId: id, name: 'Corps entier A', blocks: [], estimatedMin: 30, checks: [] }
		}
	});
	clock = t + 30 * 60_000;
	if (close) await j.append({ type: 'SessionEnded', payload: { sessionId: id, feeling: null } });
}

const label = (e: HelioEvent) =>
	`${e.type}:${(e.payload as { sessionId?: string }).sessionId ?? ''}`;
const started = (es: HelioEvent[]) =>
	es.flatMap((e) => (e.type === 'SessionStarted' ? [e.payload.sessionId] : []));

describe('explicit at', () => {
	it('is kept by the journal', async () => {
		const e = await j.append({
			type: 'SessionAbandoned',
			payload: { sessionId: 's' },
			at: 42
		});
		expect(e.at).toBe(42);
		expect((await j.allEvents())[0].at).toBe(42);
	});
});

describe('past sessions in the journal', () => {
	it('sit at their chronological place', async () => {
		await regular('a', at(10, 18));
		await regular('b', at(14, 18));
		clock = at(20, 12);
		await past('past-1', '2026-12-12');
		const all = await j.allEvents();
		expect(started(all)).toEqual(['a', 'past-1', 'b']);
		const mine = all.map(label).filter((l) => l.endsWith(':past-1'));
		expect(mine).toEqual([
			'SessionStarted:past-1',
			'BlockAdded:past-1',
			'SetLogged:past-1',
			'SessionEnded:past-1'
		]);
		const from = all.findIndex((e) => label(e) === 'SessionStarted:past-1');
		expect(all.slice(from, from + 4).map(label)).toEqual(mine);
	});

	it('are ordered between themselves whatever the order of entry', async () => {
		await regular('a', at(10, 18));
		clock = at(20, 12);
		await past('past-2', '2026-12-18');
		await past('past-1', '2026-12-12');
		expect(started(await j.allEvents())).toEqual(['a', 'past-1', 'past-2']);
	});

	it('never reorder the other events, even when the clock moved', async () => {
		await regular('a', at(18, 18));
		await regular('b', at(9, 18)); // clock set back
		await regular('c', at(19, 18));
		const before = (await j.allEvents()).map((e) => e.id);
		clock = at(20, 12);
		await past('past-1', '2026-12-12');
		const after = await j.allEvents();
		expect(after.map((e) => e.id).filter((id) => before.includes(id))).toEqual(before);
	});

	it('do not split a session that was running at that time', async () => {
		await regular('a', at(12, 18, 15));
		clock = at(20, 12);
		await past('past-1', '2026-12-12');
		expect((await j.allEvents()).map(label).slice(-2)).toEqual([
			'SessionStarted:a',
			'SessionEnded:a'
		]);
	});

	it('leave the running session and the last performance alone', async () => {
		await regular('a', at(10, 18));
		await regular('live', at(20, 11), false);
		clock = at(20, 12);
		await past('past-old', '2026-12-08', 6);
		await past('past-new', '2026-12-15', 11);
		const all = await j.allEvents();
		expect(currentSession(all)?.sessionId).toBe('live');
		expect(lastPerformance(all, 'dumbbell-bench-press')?.sessionId).toBe('past-new');
		expect(all.at(-1)?.at).toBe(at(20, 11));
	});

	it('keep later corrections and undos effective', async () => {
		const written = await past('past-1', '2026-12-12');
		const logged = written.find((e) => e.type === 'SetLogged')!;
		clock = at(1, 8); // clock moved back before the correction
		await j.append({
			type: 'SetCorrected',
			payload: { setEventId: logged.id, patch: { reps: 3 }, channel: 'tap' }
		});
		expect(effectiveSets(await j.allEvents())[0].result.reps).toBe(3);
	});

	it('survive a backup round trip', async () => {
		await regular('a', at(10, 18));
		await regular('b', at(14, 18));
		clock = at(20, 12);
		await past('past-1', '2026-12-12');
		await past('past-2', '2026-12-20');
		const all = await j.allEvents();
		const read = await readBackup(await exportBackup(all, clock).blob.text());
		expect(read.ok).toBe(true);
		if (!read.ok) return;
		await replaceAll(read.events, db);
		expect(await j.allEvents()).toEqual(all);
	});
});
