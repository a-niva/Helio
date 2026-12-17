/** L8 extensions: notification settings and the reminder plan, which the frozen domain does not carry. */

/**
 * « Prévenir en arrière-plan », stored as `SettingChanged { key, value: boolean }`.
 * `currentSettings` ignores unknown keys; read it with `sessionNotifyOn` from `$lib/notify`.
 */
export const SESSION_NOTIFY_KEY = 'session.notify';

/** One planned day of the reminder plan: what the service worker shows if the day is reached. */
export interface ReminderPlanDay {
	/** Local day, YYYY-MM-DD. */
	day: string;
	/** Usual minute of the day (0-1439). */
	minutes: number;
	title: string;
	body: string;
}

/** Small object the page writes for the service worker, which never reads the journal. */
export interface ReminderPlan {
	writtenAt: number;
	enabled: boolean;
	/** Declared absence: nothing is shown. */
	paused: boolean;
	/** Local day of the last session, or null. */
	lastSessionDay: string | null;
	/** Reminders shown in a row without a session the same day, as of `writtenAt`. */
	ignoredStreak: number;
	days: ReminderPlanDay[];
}

/** A reminder the service worker showed. */
export interface ShownReminder {
	day: string;
	at: number;
}
