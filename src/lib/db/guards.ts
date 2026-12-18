import { EVENT_SCHEMA_VERSION, type HelioEvent, type HelioEventType } from '$lib/domain';

/** `SetCadence` (L9) is an optional extension event, outside the frozen HelioEvent union. */
const EVENT_TYPES: Record<HelioEventType | 'SetCadence', true> = {
	ProfileSet: true,
	EquipmentChanged: true,
	SettingChanged: true,
	SessionStarted: true,
	SessionEnded: true,
	SessionAbandoned: true,
	SetLogged: true,
	SetCorrected: true,
	SetUndone: true,
	RestEnded: true,
	ExerciseSwapped: true,
	ExerciseSkipped: true,
	BlockAdded: true,
	CautionReported: true,
	SuggestionShown: true,
	SuggestionResolved: true,
	CoachOverride: true,
	DeloadDecision: true,
	SetCadence: true
};

const isObject = (x: unknown): x is Record<string, unknown> =>
	typeof x === 'object' && x !== null && !Array.isArray(x);

/** Light structural check: envelope only, payload must be an object. */
export function isHelioEvent(x: unknown): x is HelioEvent {
	return (
		isObject(x) &&
		typeof x.id === 'string' &&
		x.id !== '' &&
		typeof x.at === 'number' &&
		Number.isFinite(x.at) &&
		x.v === EVENT_SCHEMA_VERSION &&
		typeof x.type === 'string' &&
		Object.hasOwn(EVENT_TYPES, x.type) &&
		isObject(x.payload)
	);
}

/** Parse an exported journal. Returns an Error (never throws) when it cannot be imported. */
export function parseEvents(json: string): HelioEvent[] | Error {
	let data: unknown;
	try {
		data = JSON.parse(json);
	} catch {
		return new Error('JSON invalide');
	}
	if (!Array.isArray(data)) return new Error('Une liste d’événements est attendue');
	const ids = new Set<string>();
	for (const [i, item] of data.entries()) {
		if (isObject(item)) {
			if (typeof item.v === 'number' && item.v > EVENT_SCHEMA_VERSION)
				return new Error(`Version de schéma ${item.v} non prise en charge (événement ${i})`);
			if (typeof item.type === 'string' && !Object.hasOwn(EVENT_TYPES, item.type))
				return new Error(`Type d’événement inconnu «\u00a0${item.type}\u00a0» (événement ${i})`);
		}
		if (!isHelioEvent(item)) return new Error(`Événement invalide (position ${i})`);
		if (ids.has(item.id)) return new Error(`Identifiant en double (événement ${i})`);
		ids.add(item.id);
	}
	return data as HelioEvent[];
}
