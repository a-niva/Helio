import type { ExplanationDatum, Load } from '../../domain';
import type { ExSession } from '../journal';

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
	return String(Math.round(n * 100) / 100).replace('.', ',');
}

export function fmtLoad(load: Load, bandLabel?: (id: string) => string): string {
	switch (load.kind) {
		case 'none':
			return 'poids du corps';
		case 'implement':
			return `${fmtNum(load.kg)} kg`;
		case 'barbell':
			return `${fmtNum(load.totalKg)} kg`;
		case 'added':
			return `+${fmtNum(load.kg)} kg`;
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
	const v = values.map((x) => (x === null ? '–' : unit === 's' ? `${x} s` : String(x))).join(' · ');
	return load.kind === 'none' ? v : `${fmtLoad(load)} × ${v}`;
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

/** "+1,2 %" / "-0,4 %" from a fraction. */
export function fmtPct(x: number): string {
	const v = Math.round(x * 1000) / 10;
	return `${v > 0 ? '+' : ''}${String(v).replace('.', ',')} %`;
}
