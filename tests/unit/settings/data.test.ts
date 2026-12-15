import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createJournal, currentSettings, HelioDB } from '$lib/db';
import { exportBackup } from '$lib/backup';
import {
	APP_VERSION,
	EMPTY_BACKUP_MESSAGE,
	applyImport,
	eraseAll,
	exportData,
	prepareImport
} from '$lib/settings';
import { sampleNewEvents } from '../db/fixtures';

let n = 0;
let db: HelioDB;
beforeEach(async () => {
	db = new HelioDB(`l11-data-${n++}`);
	await db.open();
});

describe('export', () => {
	it('writes lastExportAt after an export and passes the app version', async () => {
		const j = createJournal(db);
		await j.appendMany(sampleNewEvents());
		let seen = '';
		const outcome = await exportData(j, {
			events: () => j.allEvents(),
			now: () => 1_800_000_000_000,
			share: async (f) => {
				seen = await f.blob.text();
				return 'downloaded';
			}
		});
		expect(outcome).toBe('downloaded');
		expect(JSON.parse(seen).appVersion).toBe(APP_VERSION);
		expect(currentSettings(await j.allEvents()).data.lastExportAt).toBe(1_800_000_000_000);
	});

	it('does not record an export the user cancelled', async () => {
		const j = createJournal(db);
		await j.appendMany(sampleNewEvents());
		const before = (await j.allEvents()).length;
		await exportData(j, { events: () => j.allEvents(), share: async () => 'cancelled' });
		expect((await j.allEvents()).length).toBe(before);
	});
});

describe('import', () => {
	it('blocks an empty backup with a clear message', async () => {
		const empty = exportBackup([], Date.now());
		const r = await prepareImport(empty.blob);
		expect(r).toEqual({ ok: false, reason: EMPTY_BACKUP_MESSAGE });
		await expect(applyImport([], db)).rejects.toThrow();
	});

	it('reads a valid backup and replaces the journal', async () => {
		const src = createJournal(db);
		await src.appendMany(sampleNewEvents());
		const events = await src.allEvents();
		const r = await prepareImport(exportBackup(events, Date.now(), APP_VERSION).blob);
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		const other = new HelioDB(`l11-data-b-${n++}`);
		await other.open();
		await applyImport(r.events, other);
		expect((await createJournal(other).allEvents()).length).toBe(events.length);
	});
});

describe('erase all', () => {
	it('can be undone', async () => {
		const j = createJournal(db);
		await j.appendMany(sampleNewEvents());
		const events = await j.allEvents();
		const undo = await eraseAll(db);
		expect(await j.allEvents()).toHaveLength(0);
		await undo();
		expect(await j.allEvents()).toEqual(events);
	});
});
