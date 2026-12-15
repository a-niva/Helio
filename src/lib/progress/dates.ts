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
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** "Mar. 15" */
export function formatDay(at: number): string {
	return cap(new Date(at).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }));
}

/** "12 déc." */
export function formatShortDate(at: number): string {
	return new Date(at)
		.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
		.replace(' ', NBSP);
}

/** "Décembre", with the year when it is not the current one. */
export function formatMonth(at: number, now: number): string {
	const d = new Date(at);
	const month = cap(d.toLocaleDateString('fr-FR', { month: 'long' }));
	return d.getFullYear() === new Date(now).getFullYear() ? month : `${month} ${d.getFullYear()}`;
}

export function plural(n: number, one: string, many: string): string {
	return n === 1 ? one : many;
}
