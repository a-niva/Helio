import type { HelioEvent, Settings } from '$lib/domain';

export const EXPORT_REMINDER_DAYS = 30;
const DAY_MS = 86_400_000;

/** True when no export for 30 days, or never exported after at least one finished session. */
export function exportReminderDue(
	settings: Settings,
	now: number,
	events: readonly HelioEvent[]
): boolean {
	const last = settings.data.lastExportAt;
	if (last === null) return events.some((e) => e.type === 'SessionEnded');
	return now - last >= EXPORT_REMINDER_DAYS * DAY_MS;
}
