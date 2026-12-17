import type { HelioEvent } from '../domain/events';
import { SESSION_NOTIFY_KEY } from '../domain/ext-l8';

/** « Prévenir en arrière-plan » (latest value of the L8 extension key, off by default). */
export function sessionNotifyOn(events: readonly HelioEvent[]): boolean {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type === 'SettingChanged' && e.payload.key === SESSION_NOTIFY_KEY)
			return e.payload.value === true;
	}
	return false;
}
