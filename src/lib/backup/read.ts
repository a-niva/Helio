import { parseEvents } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { BACKUP_FORMAT, BACKUP_FORMAT_VERSION, type BackupPreview } from './format';

export type ReadBackupResult =
	{ ok: true; preview: BackupPreview; events: HelioEvent[] } | { ok: false; reason: string };

const fail = (reason: string): ReadBackupResult => ({ ok: false, reason });

export async function readBackup(input: Blob | string): Promise<ReadBackupResult> {
	let text: string;
	try {
		text = typeof input === 'string' ? input : await input.text();
	} catch {
		return fail('Impossible de lire ce fichier.');
	}
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		return fail('Ce fichier n’est pas une sauvegarde Helio lisible.');
	}
	if (typeof data !== 'object' || data === null || Array.isArray(data))
		return fail('Ce fichier n’est pas une sauvegarde Helio.');
	const d = data as Record<string, unknown>;
	if (d.format !== BACKUP_FORMAT) return fail('Ce fichier n’est pas une sauvegarde Helio.');
	if (
		typeof d.formatVersion !== 'number' ||
		!Number.isInteger(d.formatVersion) ||
		d.formatVersion < 1
	)
		return fail('Ce fichier est abîmé.');
	if (d.formatVersion > BACKUP_FORMAT_VERSION)
		return fail('Cette sauvegarde vient d’une version plus récente de Helio. Mets l’app à jour.');
	if (typeof d.exportedAt !== 'number' || !Number.isFinite(d.exportedAt))
		return fail('Ce fichier est abîmé.');
	if (!Array.isArray(d.events)) return fail('Ce fichier est abîmé.');
	const events = parseEvents(JSON.stringify(d.events));
	if (events instanceof Error) return fail('Ce fichier est abîmé : des données sont invalides.');
	if (d.eventCount !== events.length)
		return fail('Ce fichier est incomplet : le nombre d’événements ne correspond pas.');

	let firstAt: number | null = null;
	let lastAt: number | null = null;
	const ended = new Set<string>();
	for (const e of events) {
		if (firstAt === null || e.at < firstAt) firstAt = e.at;
		if (lastAt === null || e.at > lastAt) lastAt = e.at;
		if (e.type === 'SessionEnded') ended.add(e.payload.sessionId);
	}
	return {
		ok: true,
		events,
		preview: {
			eventCount: events.length,
			sessions: ended.size,
			firstAt,
			lastAt,
			exportedAt: d.exportedAt
		}
	};
}
