import { fmtDateShort, fmtMonth } from '$lib/ui/format';

/** Monday 00:00, local time. */
export function weekStart(at: number): number {
	const d = new Date(at);
	d.setHours(0, 0, 0, 0);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return d.getTime();
}

export function addWeeks(start: number, n: number): number {
	const d = new Date(start);
	d.setDate(d.getDate() + 7 * n);
	return d.getTime();
}

const NBSP = '\u00a0';

/** "mar. 15 déc." */
export function formatDay(at: number): string {
	return fmtDateShort(at);
}

/** "12 déc." */
export function formatShortDate(at: number): string {
	return new Date(at)
		.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
		.replace(' ', NBSP);
}

/** "décembre 2026" */
export function formatMonth(at: number): string {
	return fmtMonth(at);
}

export function plural(n: number, one: string, many: string): string {
	return n === 1 ? one : many;
}
