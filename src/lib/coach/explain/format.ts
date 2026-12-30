import type { ExplanationDatum, Load } from '../../domain';
import type { ExSession } from '../journal';
import { fmtKg, fmtSets as fmtPair, formatNumber } from '../../ui/format';

const MONTHS = [
	'janv.',
	'févr.',
	'mars',
	'avr.',
	'mai',
	'juin',
	'juil.',
	'août',
	'sept.',
	'oct.',
	'nov.',
	'déc.'
];

/** "12 déc." (UTC, so the output never depends on the machine). */
export function fmtDate(at: number): string {
	const d = new Date(at);
	return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function fmtNum(n: number): string {
	return formatNumber(n);
}

export function fmtLoad(load: Load, bandLabel?: (id: string) => string): string {
	switch (load.kind) {
		case 'none':
			return 'poids du corps';
		case 'implement':
			return fmtKg(load.kg);
		case 'barbell':
			return fmtKg(load.totalKg);
		case 'added':
			return `+${fmtKg(load.kg)}`;
		case 'band':
			return `élastique ${bandLabel ? bandLabel(load.levelId) : load.levelId}`;
	}
}

/** "24 kg × 12 · 12 · 12" */
export function fmtSets(
	load: Load,
	values: (number | null)[],
	unit: 'reps' | 's' = 'reps'
): string {
	const v = values
		.map((x) => (x === null ? '–' : unit === 's' ? `${x}\u00a0s` : String(x)))
		.join(' · ');
	if (load.kind === 'none') return v;
	// Data lines name the pair; reason sentences (fmtLoad) stay per dumbbell to keep them short.
	const pair = load.kind === 'implement' && load.count === 2;
	return `${pair ? fmtPair(2, load.kg) : fmtLoad(load)}\u00a0×\u00a0${v}`;
}

export function datumOfSession(se: ExSession, isHold: boolean): ExplanationDatum {
	const first = se.sets[0];
	const rirs = se.sets.map((s) => s.result.rir).filter((r): r is number => r !== null);
	const vals = se.sets.map((s) => (isHold ? s.result.holdS : s.result.reps));
	return {
		label: fmtDate(se.at),
		value: fmtSets(first.result.load, vals, isHold ? 's' : 'reps'),
		note: rirs.length ? `${Math.min(...rirs)} en réserve` : null
	};
}
