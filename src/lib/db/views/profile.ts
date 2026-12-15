import {
	DEFAULT_SETTINGS,
	type Equipment,
	type HelioEvent,
	type Profile,
	type Settings
} from '$lib/domain';

export function currentProfile(events: readonly HelioEvent[]): Profile | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type === 'ProfileSet') return e.payload.profile;
	}
	return null;
}

export function currentEquipment(events: readonly HelioEvent[]): Equipment | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type === 'EquipmentChanged') return e.payload.equipment;
	}
	return null;
}

const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

/** Defaults merged with SettingChanged events (dotted keys, e.g. "voice.engine"), in order. */
export function currentSettings(events: readonly HelioEvent[]): Settings {
	const settings = structuredClone(DEFAULT_SETTINGS) as unknown as Record<string, unknown>;
	for (const e of events) {
		if (e.type !== 'SettingChanged') continue;
		const path = e.payload.key.split('.');
		if (path.some((s) => FORBIDDEN.has(s) || s === '')) continue;
		let node = settings;
		let ok = true;
		for (const seg of path.slice(0, -1)) {
			const next = node[seg];
			if (typeof next !== 'object' || next === null || Array.isArray(next)) {
				ok = false;
				break;
			}
			node = next as Record<string, unknown>;
		}
		const last = path[path.length - 1];
		if (ok && Object.hasOwn(node, last)) node[last] = e.payload.value;
	}
	return settings as unknown as Settings;
}

/** Exercise ids whose coach adjustments are locked. */
export function coachOverrides(events: readonly HelioEvent[]): Set<string> {
	const locked = new Set<string>();
	for (const e of events)
		if (e.type === 'CoachOverride') {
			if (e.payload.locked) locked.add(e.payload.exerciseId);
			else locked.delete(e.payload.exerciseId);
		}
	return locked;
}
