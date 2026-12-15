/** Points of a polyline fitted in a w × h box (padding p); a flat line when the series is constant. */
export function sparkPoints(values: readonly number[], w = 64, h = 24, p = 2): string {
	if (values.length === 0) return '';
	const lo = Math.min(...values);
	const hi = Math.max(...values);
	const span = hi - lo || 1;
	const step = values.length > 1 ? (w - 2 * p) / (values.length - 1) : 0;
	return values
		.map((v, i) => {
			const x = values.length > 1 ? p + i * step : w / 2;
			const y = hi === lo ? h / 2 : h - p - ((v - lo) / span) * (h - 2 * p);
			return `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`;
		})
		.join(' ');
}
