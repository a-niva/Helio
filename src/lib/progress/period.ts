import { addWeeks, weekStart } from './dates';

export type Period = '4w' | '3m' | 'all';

export const PERIODS: readonly { id: Period; label: string }[] = [
	{ id: '4w', label: '4 sem.' },
	{ id: '3m', label: '3 mois' },
	{ id: 'all', label: 'Tout' }
];

/** "sur 4 semaines", for the answers. */
export const PERIOD_PHRASE: Record<Period, string> = {
	'4w': 'sur 4 semaines',
	'3m': 'sur 3 mois',
	all: 'depuis le début'
};

export function isPeriod(v: string | null | undefined): v is Period {
	return v === '4w' || v === '3m' || v === 'all';
}

/** First instant of the period ending at `now` (-Infinity for « Tout »). */
export function periodSince(p: Period, now: number): number {
	if (p === 'all') return -Infinity;
	const d = new Date(now);
	if (p === '4w') d.setDate(d.getDate() - 28);
	else d.setMonth(d.getMonth() - 3);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}

/** Number of full weeks before the current one covered by the period (at least 1). */
export function periodWeeks(p: Period, now: number, firstAt: number | null): number {
	if (p === '4w') return 4;
	if (p === '3m') return 13;
	if (firstAt === null) return 1;
	let n = 0;
	const current = weekStart(now);
	while (addWeeks(current, -(n + 1)) >= weekStart(firstAt) && n < 104) n++;
	return Math.max(1, n);
}
