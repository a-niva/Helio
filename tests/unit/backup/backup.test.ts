import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createJournal, currentSettings, HelioDB, sessionState } from '$lib/db';
import {
	exportBackup,
	exportReminderDue,
	importBackup,
	readBackup,
	shareOrDownload,
	type BackupFile
} from '$lib/backup';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { sampleNewEvents } from '../db/fixtures';

let n = 0;
let src: HelioDB;
let dst: HelioDB;
beforeEach(async () => {
	src = new HelioDB(`bk-src-${n}`);
	dst = new HelioDB(`bk-dst-${n++}`);
	await src.open();
	await dst.open();
});

const seed = async (db: HelioDB) => {
	let i = 0;
	let t = 1_700_000_000_000;
	const j = createJournal(db, { now: () => (t += 1000), newId: () => `id${i++}` });
	await j.appendMany(sampleNewEvents());
	return j;
};

const fileOf = async (events: Parameters<typeof exportBackup>[0]) =>
	exportBackup(events, new Date(2026, 11, 5, 10).getTime());

describe('export / read / import', () => {
	it('round-trips journal and views on an empty db', async () => {
		const sj = await seed(src);
		const events = await sj.allEvents();
		const file = await fileOf(events);
		expect(file.filename).toBe('helio-2026-12-05.json');
		const r = await readBackup(file.blob);
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		expect(r.preview).toMatchObject({ eventCount: events.length, sessions: 1 });
		expect(r.preview.firstAt).toBe(events[0].at);
		expect(r.preview.lastAt).toBe(events[events.length - 1].at);
		await importBackup(r.events, dst);
		const dj = createJournal(dst);
		const back = await dj.allEvents();
		expect(back).toEqual(events);
		expect(sessionState(back, 's1')).toEqual(sessionState(events, 's1'));
		expect(currentSettings(back)).toEqual(currentSettings(events));
	});

	it('accepts a string input and an empty journal', async () => {
		const file = await fileOf([]);
		const r = await readBackup(await file.blob.text());
		expect(r).toMatchObject({ ok: true, preview: { eventCount: 0, firstAt: null, lastAt: null } });
	});

	it('replaces existing data on import', async () => {
		const sj = await seed(src);
		await seed(dst);
		const events = (await sj.allEvents()).slice(0, 3);
		await importBackup(events, dst);
		expect(await createJournal(dst).allEvents()).toEqual(events);
	});

	it('rejects bad files without touching the db', async () => {
		const dj = await seed(dst);
		const before = await dj.allEvents();
		const good = JSON.parse(await (await fileOf(before)).blob.text());
		const bad: Record<string, string> = {
			'not json': '{oops',
			array: '[]',
			'wrong format': JSON.stringify({ ...good, format: 'other' }),
			'future version': JSON.stringify({ ...good, formatVersion: 2 }),
			'bad count': JSON.stringify({ ...good, eventCount: good.eventCount + 1 }),
			'bad event': JSON.stringify({ ...good, events: [{ id: 'x' }], eventCount: 1 }),
			'no events': JSON.stringify({ ...good, events: undefined }),
			'duplicate ids': JSON.stringify({
				...good,
				events: [good.events[0], good.events[0]],
				eventCount: 2
			})
		};
		for (const [name, text] of Object.entries(bad)) {
			const r = await readBackup(text);
			expect(r.ok, name).toBe(false);
			if (!r.ok) expect(r.reason.length).toBeGreaterThan(5);
		}
		expect(await dj.allEvents()).toEqual(before);
	});

	it('leaves the journal intact when import fails midway', async () => {
		const dj = await seed(dst);
		const before = await dj.allEvents();
		const dup = [before[0], before[0]];
		await expect(importBackup(dup, dst)).rejects.toBeDefined();
		expect(await dj.allEvents()).toEqual(before);
	});
});

describe('exportReminderDue', () => {
	const DAY = 86_400_000;
	const ended = [
		{ id: 'a', at: 1, v: 1, type: 'SessionEnded', payload: { sessionId: 's', feeling: null } }
	] as never;
	const withLast = (lastExportAt: number | null) => ({
		...DEFAULT_SETTINGS,
		data: { lastExportAt }
	});
	it('never exported: due only after a finished session', () => {
		expect(exportReminderDue(withLast(null), 1000, [])).toBe(false);
		expect(exportReminderDue(withLast(null), 1000, ended)).toBe(true);
	});
	it('due after 30 days', () => {
		const now = 100 * DAY;
		expect(exportReminderDue(withLast(now - 29 * DAY), now, ended)).toBe(false);
		expect(exportReminderDue(withLast(now - 30 * DAY), now, ended)).toBe(true);
	});
});

describe('shareOrDownload', () => {
	const file: BackupFile = {
		blob: new Blob(['{}'], { type: 'application/json' }),
		filename: 'helio-2026-12-05.json'
	};
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});
	const stubNav = (nav: object) => vi.stubGlobal('navigator', nav);
	const stubDom = () => {
		const a = { click: vi.fn(), remove: vi.fn(), style: {} } as Record<string, unknown>;
		vi.stubGlobal('document', {
			createElement: vi.fn(() => a),
			body: { appendChild: vi.fn() }
		});
		vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() });
		return a;
	};

	it('shares when files can be shared', async () => {
		const share = vi.fn().mockResolvedValue(undefined);
		stubNav({ canShare: () => true, share });
		expect(await shareOrDownload(file)).toBe('shared');
		expect(share.mock.calls[0][0].files[0].name).toBe(file.filename);
	});
	it('downloads when sharing is unavailable', async () => {
		stubNav({});
		const a = stubDom();
		expect(await shareOrDownload(file)).toBe('downloaded');
		expect(a.download).toBe(file.filename);
		expect(a.click).toHaveBeenCalled();
	});
	it('downloads when canShare refuses files', async () => {
		stubNav({ canShare: () => false, share: vi.fn() });
		stubDom();
		expect(await shareOrDownload(file)).toBe('downloaded');
	});
	it('reports cancel on AbortError, without downloading', async () => {
		const share = vi.fn().mockRejectedValue(new DOMException('x', 'AbortError'));
		stubNav({ canShare: () => true, share });
		const a = stubDom();
		expect(await shareOrDownload(file)).toBe('cancelled');
		expect(a.click).not.toHaveBeenCalled();
	});
});
