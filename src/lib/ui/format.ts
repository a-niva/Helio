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
