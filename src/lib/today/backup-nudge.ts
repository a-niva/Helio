/* When the home screen may remind the user to export: due, and not postponed recently. */
import { EXPORT_REMINDER_DAYS, exportReminderDue } from '$lib/backup/reminder';
import type { HelioEvent, Settings } from '$lib/domain';

export const POSTPONED_KEY = 'helio.backup.postponed';
const DAY_MS = 86_400_000;
/** A first copy matters once there is something to lose. */
export const MIN_SESSIONS = 3;

export function backupNudgeDue(
	settings: Settings,
	now: number,
	events: readonly HelioEvent[],
	postponedAt: number | null
): boolean {
	if (postponedAt !== null && now - postponedAt < EXPORT_REMINDER_DAYS * DAY_MS) return false;
	if (events.filter((e) => e.type === 'SessionEnded').length < MIN_SESSIONS) return false;
	return exportReminderDue(settings, now, events);
}

export function readPostponed(): number | null {
	try {
		return Number(localStorage.getItem(POSTPONED_KEY)) || null;
	} catch {
		return null;
	}
}

export function postpone(now: number): void {
	try {
		localStorage.setItem(POSTPONED_KEY, String(now));
	} catch {
		/* storage unavailable: the line shows again, which is harmless */
	}
}
