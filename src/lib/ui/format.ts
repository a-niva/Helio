/** Formats seconds as m:ss (negative values keep their sign handling to the caller). */
export function formatDuration(totalSeconds: number): string {
	const s = Math.max(0, Math.floor(totalSeconds));
	const m = Math.floor(s / 60);
	return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** French decimal formatting, at most 2 decimals, no grouping. */
export function formatNumber(n: number): string {
	return String(Math.round(n * 100) / 100).replace('.', ',');
}

/** Session clock: m:ss, or h:mm:ss from one hour. */
export function formatClock(totalSeconds: number): string {
	const s = Math.max(0, Math.floor(totalSeconds));
	const h = Math.floor(s / 3600);
	const rest = formatDuration(s - h * 3600);
	return h > 0 ? `${h}:${rest.padStart(5, '0')}` : rest;
}

/** Joins a number and its unit with a non-breaking space: "24 kg". */
export function withUnit(value: number | string, unit: string): string {
	const v = typeof value === 'number' ? formatNumber(value) : value;
	return `${v}\u00a0${unit}`;
}

const NBSP = ' ';
const MINUS = '−';

function signed(n: number): string {
	return n < 0 ? `${MINUS}${formatNumber(-n)}` : formatNumber(n);
}

/** "16 kg", "22,5 kg", "−2 kg". */
export function fmtKg(kg: number): string {
	return `${signed(kg)}${NBSP}kg`;
}

/** "3 séries · 8–12", "1 série · 45 s": « × » is kept for loads. */
export function fmtScheme(sets: number, values: string): string {
	return `${sets}${NBSP}série${sets > 1 ? 's' : ''} · ${values}`;
}

/** "2 × 16 kg". */
export function fmtSets(count: number, kg: number): string {
	return `${count}${NBSP}×${NBSP}${fmtKg(kg)}`;
}

/** "40 %" from a percentage value (not a fraction). */
export function fmtPercent(percent: number): string {
	return `${signed(percent)}${NBSP}%`;
}

/** "8–12", or "8" when both ends are equal. */
export function fmtRange(min: number, max: number): string {
	return min === max ? String(min) : `${min}–${max}`;
}

const SHORT = new Intl.DateTimeFormat('fr-FR', {
	weekday: 'short',
	day: 'numeric',
	month: 'short'
});
const LONG = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** "mar. 16 déc." */
export function fmtDateShort(at: number): string {
	return SHORT.format(at);
}

/** "mardi 16 décembre". */
export function fmtDateLong(at: number): string {
	return LONG.format(at);
}

/** "décembre 2026". */
export function fmtMonth(at: number): string {
	return MONTH.format(at);
}

/** "mar. 16 déc. · 14:05". */
export function fmtDateTime(at: number): string {
	return `${SHORT.format(at)} · ${TIME.format(at)}`;
}
