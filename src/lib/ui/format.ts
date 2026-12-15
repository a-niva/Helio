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
