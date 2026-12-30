/** Today and the 13 days before it. */
export const PAST_DAYS = 14;

export interface DayChoice {
	/** Local day, YYYY-MM-DD. */
	key: string;
	label: string;
	/** Local midnight. */
	at: number;
}

const SHORT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' });
const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(at: number): string {
	const d = new Date(at);
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Most recent first. */
export function dayChoices(now: number): DayChoice[] {
	return Array.from({ length: PAST_DAYS }, (_, back) => {
		const d = new Date(now);
		d.setHours(0, 0, 0, 0);
		d.setDate(d.getDate() - back);
		const at = d.getTime();
		const label =
			back === 0 ? 'Aujourd’hui' : back === 1 ? 'Hier' : SHORT.format(at).replace(' ', '\u00a0');
		return { key: dayKey(at), label, at };
	});
}

export function parseDay(value: string | null, now: number): string | null {
	return dayChoices(now).find((d) => d.key === value)?.key ?? null;
}
