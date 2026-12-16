<script lang="ts" module>
	export interface ChartPoint {
		x: number;
		y: number;
		/** Caption under the axis. */
		label?: string;
	}
</script>

<script lang="ts">
	import { bestPointIndex, niceAxis } from './chart';

	let {
		points,
		label,
		width = 350,
		height = 168
	}: { points: ChartPoint[]; label: string; width?: number; height?: number } = $props();

	const L = 10;
	const R = 32;
	const top = 26;
	const bottom = 20;
	const axisBottom = $derived(height - bottom);

	const ys = $derived(points.map((p) => p.y));
	const axisY = $derived(ys.length ? niceAxis(Math.min(...ys), Math.max(...ys)) : niceAxis(0, 1));
	const lo = $derived(axisY.min);
	const hi = $derived(axisY.max);
	const ticks = $derived(axisY.ticks);
	const bestIdx = $derived(bestPointIndex(ys));
	const xs = $derived(points.map((p) => p.x));
	const xLo = $derived(xs.length ? Math.min(...xs) : 0);
	const xHi = $derived(xs.length ? Math.max(...xs) : 1);

	function px(x: number): number {
		const span = xHi - xLo || 1;
		return L + ((x - xLo) / span) * (width - R - L);
	}
	function py(y: number): number {
		return axisBottom - ((y - lo) / (hi - lo)) * (axisBottom - top);
	}
	function fmt(n: number): string {
		return String(Math.round(n * 10) / 10).replace('.', ',');
	}

	const coords = $derived(points.map((p) => ({ ...p, cx: px(p.x), cy: py(p.y) })));
	const path = $derived(coords.map((c) => `${c.cx},${c.cy}`).join(' '));
	const last = $derived(coords[coords.length - 1]);
</script>

<svg viewBox="0 0 {width} {height}" {width} {height} role="img" aria-label={label}>
	{#each ticks as t (t)}
		<line class="grid" x1="0" x2={width - R + 12} y1={py(t)} y2={py(t)} />
		<text class="tick" x="0" y={py(t) - 3}>{fmt(t)}</text>
	{/each}
	{#if coords.length > 1}
		<polyline class="line" points={path} />
	{/if}
	{#each coords as c, i (i)}
		{#if c.label}<text class="xl" x={c.cx} y={height - 2} text-anchor="middle">{c.label}</text>{/if}
		{#if i === bestIdx}
			<path
				class="dot record"
				d="M{c.cx} {c.cy - 7}L{c.cx + 7} {c.cy}L{c.cx} {c.cy + 7}L{c.cx - 7} {c.cy}Z"
			/>
		{:else}
			<circle class="dot" cx={c.cx} cy={c.cy} r="4" />
		{/if}
	{/each}
	{#if last}
		<text class="val" x={last.cx} y={last.cy - 13} text-anchor="middle">{fmt(last.y)}</text>
	{/if}
</svg>

<style>
	svg {
		display: block;
		max-width: 100%;
		height: auto;
	}
	.grid {
		stroke: var(--line);
	}
	text {
		font-family: var(--f-mono);
	}
	.tick,
	.xl {
		font-size: 13px;
		fill: var(--dust);
		text-transform: uppercase;
	}
	.line {
		fill: none;
		stroke: var(--bone);
		stroke-width: 2;
		stroke-linejoin: round;
	}
	.dot {
		fill: var(--dust);
		stroke: var(--floor);
		stroke-width: 2;
	}
	.dot.record {
		fill: var(--pr);
	}
	.val {
		font-size: 13px;
		font-weight: 700;
		fill: var(--bone);
	}
</style>
