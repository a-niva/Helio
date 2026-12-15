import type { HelioEvent, Settings } from '$lib/domain';
import type { Journal } from '$lib/db';
import { PREFERRED_DAYS_KEY, type WeekDay } from '$lib/domain/ext-l11';
import { isValidSetting, settingAt } from './definitions';

/**
 * Records a setting change as a `SettingChanged` event. Returns false (and writes nothing)
 * when the value is invalid or unchanged.
 */
export async function changeSetting(
	journal: Pick<Journal, 'append'>,
	current: Settings,
	key: string,
	value: unknown
): Promise<boolean> {
	if (!isValidSetting(key, value)) return false;
	if (JSON.stringify(settingAt(current, key)) === JSON.stringify(value)) return false;
	await journal.append({ type: 'SettingChanged', payload: { key, value } });
	return true;
}

/** Training days chosen at onboarding (latest value), or null. */
export function preferredDays(events: readonly HelioEvent[]): WeekDay[] | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type === 'SettingChanged' && e.payload.key === PREFERRED_DAYS_KEY) {
			const v = e.payload.value;
			if (Array.isArray(v) && v.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))
				return v as WeekDay[];
		}
	}
	return null;
}

/** True until a profile exists: the app should open the onboarding. */
export function needsOnboarding(events: readonly HelioEvent[]): boolean {
	return !events.some((e) => e.type === 'ProfileSet');
}
