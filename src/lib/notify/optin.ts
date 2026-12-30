/* One-time opt-in card of the home screen, offered after a real session (never at onboarding). */
import { createJournal, db, effectiveSets, type Journal } from '$lib/db';
import type { HelioEvent, Settings } from '$lib/domain';
import { SESSION_NOTIFY_KEY } from '../domain/ext-l8';
import { sessionNotifyOn } from './settings';
import { periodicSyncSupported, requestPermission } from './show';

const DISMISSED_KEY = 'helio.notify.optin-dismissed';

export interface OptInInput {
	events: readonly HelioEvent[];
	settings: Settings;
	dismissed: boolean;
	permission: NotificationPermission | 'unsupported';
	supported: boolean;
}

export function optInDue(i: OptInInput): boolean {
	if (!i.supported || i.dismissed) return false;
	if (i.permission === 'denied' || i.permission === 'unsupported') return false;
	if (i.settings.engagement.reminders || sessionNotifyOn(i.events)) return false;
	const trained = new Set(effectiveSets(i.events).map((s) => s.sessionId));
	return i.events.some((e) => e.type === 'SessionEnded' && trained.has(e.payload.sessionId));
}

export interface EnableDeps {
	request?: () => Promise<NotificationPermission>;
	journal?: Pick<Journal, 'append'>;
	periodicSupported?: () => boolean;
}

/** Call from the tap on « Autoriser »: the permission prompt needs the user gesture. */
export async function enableNotifications(deps: EnableDeps = {}): Promise<'enabled' | 'denied'> {
	if ((await (deps.request ?? requestPermission)()) !== 'granted') return 'denied';
	const journal = deps.journal ?? createJournal(db);
	const turnOn = (key: string) =>
		journal.append({ type: 'SettingChanged', payload: { key, value: true } });
	await turnOn(SESSION_NOTIFY_KEY);
	if ((deps.periodicSupported ?? periodicSyncSupported)()) await turnOn('engagement.reminders');
	return 'enabled';
}

type FlagStorage = () => Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage: FlagStorage = () => localStorage;

export function readOptInDismissed(storage: FlagStorage = browserStorage): boolean {
	try {
		return storage().getItem(DISMISSED_KEY) === '1';
	} catch {
		return false;
	}
}

export function dismissOptIn(storage: FlagStorage = browserStorage): void {
	try {
		storage().setItem(DISMISSED_KEY, '1');
	} catch {
		// private mode: the card may come back
	}
}
