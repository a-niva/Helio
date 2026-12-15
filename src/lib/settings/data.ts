import { allEvents, db, replaceAll, wipeAll, type HelioDB, type Journal } from '$lib/db';
import {
	exportBackup,
	importBackup,
	readBackup,
	shareOrDownload,
	type BackupFile,
	type BackupPreview,
	type ShareOutcome
} from '$lib/backup';
import type { HelioEvent } from '$lib/domain';
import { APP_VERSION } from './app-version';

export const EMPTY_BACKUP_MESSAGE =
	'Ce fichier est vide : aucune séance à restaurer. Tes données actuelles sont conservées.';

export interface ExportDeps {
	events: () => Promise<HelioEvent[]>;
	share: (file: BackupFile) => Promise<ShareOutcome>;
	now: () => number;
}

/** Exports the journal; records `data.lastExportAt` unless the user cancelled the share sheet. */
export async function exportData(
	journal: Pick<Journal, 'append'>,
	deps: Partial<ExportDeps> = {}
): Promise<ShareOutcome> {
	const now = (deps.now ?? Date.now)();
	const events = await (deps.events ?? allEvents)();
	const file = exportBackup(events, now, APP_VERSION);
	const outcome = await (deps.share ?? shareOrDownload)(file);
	if (outcome !== 'cancelled')
		await journal.append({
			type: 'SettingChanged',
			payload: { key: 'data.lastExportAt', value: now }
		});
	return outcome;
}

export type PreparedImport =
	{ ok: true; events: HelioEvent[]; preview: BackupPreview } | { ok: false; reason: string };

/** Reads a backup file; refuses files that hold no event. */
export async function prepareImport(file: Blob | string): Promise<PreparedImport> {
	const r = await readBackup(file);
	if (!r.ok) return r;
	if (r.events.length === 0) return { ok: false, reason: EMPTY_BACKUP_MESSAGE };
	return r;
}

export async function applyImport(
	events: readonly HelioEvent[],
	database: HelioDB = db
): Promise<void> {
	if (events.length === 0) throw new Error(EMPTY_BACKUP_MESSAGE);
	await importBackup(events, database);
}

/** Erases the journal and returns a function that puts everything back. */
export async function eraseAll(database: HelioDB = db): Promise<() => Promise<void>> {
	const snapshot = await database.events.orderBy('seq').toArray();
	await wipeAll(database);
	return async () => {
		const events = snapshot.map(({ seq: _seq, ...e }) => (void _seq, e as HelioEvent));
		await replaceAll(events, database);
	};
}
