import type { Equipment, Load, Suggestion, Tempo } from '$lib/domain';
import { bandLabel } from '$lib/session/format';
import { formatNumber } from '$lib/ui/format';

const NBSP = ' ';

/** « 14 kg » → « 14 kg » with a non-breaking space; « 2 × 14 kg » too. */
function tight(text: string): string {
	return text.replace(/ (kg|s)$/, `${NBSP}$1`).replace(/ × /g, `${NBSP}×${NBSP}`);
}

/**
 * The one value format of S09 (E08-03): `élastique rouge × 12`, `2 × 14 kg`, `× 6`, `45 s`.
 * A loaded exercise shows its load only; a band or bodyweight exercise shows its reps.
 */
export function startValue(
	load: Load,
	reps: number | null,
	holdS: number | null,
	equipment: Equipment
): string {
	if (holdS !== null) return `${formatNumber(holdS)}${NBSP}s`;
	switch (load.kind) {
		case 'none':
			return reps === null ? '' : `×${NBSP}${reps}`;
		case 'band': {
			const label = bandLabel(equipment, load.levelId);
			return reps === null ? label : `${label}${NBSP}×${NBSP}${reps}`;
		}
		case 'implement':
			return tight(
				load.count === 2 ? `2 × ${formatNumber(load.kg)} kg` : `${formatNumber(load.kg)} kg`
			);
		case 'barbell':
			return tight(`${formatNumber(load.totalKg)} kg`);
		case 'added':
			return tight(`+${NBSP}${formatNumber(load.kg)} kg`);
	}
}

function isLoad(v: unknown): v is Load {
	return typeof v === 'object' && v !== null && 'kind' in v;
}

function isTempo(v: unknown): v is Tempo {
	return typeof v === 'object' && v !== null && 'eccentricS' in v;
}

/** A suggested (or previous) value of any field, with its unit. */
export function fieldValue(
	field: Suggestion['field'],
	value: unknown,
	equipment: Equipment,
	nameOf: (id: string) => string = (id) => id
): string | null {
	if (value === null || value === undefined) return null;
	switch (field) {
		case 'load':
			return isLoad(value) ? startValue(value, null, null, equipment) : null;
		case 'reps':
			return typeof value === 'number' ? `×${NBSP}${value}` : null;
		case 'hold':
		case 'rest':
			return typeof value === 'number' ? `${formatNumber(value)}${NBSP}s` : null;
		case 'sets':
			return typeof value === 'number' ? `${value}${NBSP}séries` : null;
		case 'tempo': {
			if (!isTempo(value)) return null;
			const bits: string[] = [];
			if (value.eccentricS > 0) bits.push(`descente ${value.eccentricS}${NBSP}s`);
			if (value.pauseS > 0) bits.push(`pause ${value.pauseS}${NBSP}s`);
			return bits.length ? bits.join(' · ') : 'tempo libre';
		}
		case 'variant':
			return typeof value === 'string' ? nameOf(value) : null;
		case 'frequency':
			return typeof value === 'number' ? `${value}${NBSP}séances` : null;
		case 'deload':
			return 'Allègement';
	}
}
