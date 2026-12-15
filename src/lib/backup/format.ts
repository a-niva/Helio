import type { HelioEvent } from '$lib/domain';

export const BACKUP_FORMAT = 'helio-backup';
export const BACKUP_FORMAT_VERSION = 1;
export const APP_VERSION = '0.0.1';

export interface BackupFileContent {
	format: typeof BACKUP_FORMAT;
	formatVersion: number;
	exportedAt: number;
	appVersion: string;
	eventCount: number;
	events: HelioEvent[];
}

export interface BackupFile {
	blob: Blob;
	filename: string;
}

export interface BackupPreview {
	eventCount: number;
	/** Finished sessions. */
	sessions: number;
	firstAt: number | null;
	lastAt: number | null;
	exportedAt: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function backupFilename(now: number): string {
	const d = new Date(now);
	return `helio-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export function exportBackup(
	events: readonly HelioEvent[],
	now: number,
	appVersion: string = APP_VERSION
): BackupFile {
	const content: BackupFileContent = {
		format: BACKUP_FORMAT,
		formatVersion: BACKUP_FORMAT_VERSION,
		exportedAt: now,
		appVersion,
		eventCount: events.length,
		events: [...events]
	};
	return {
		blob: new Blob([JSON.stringify(content)], { type: 'application/json' }),
		filename: backupFilename(now)
	};
}
