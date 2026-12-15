<script lang="ts">
	import type { SeriesPoint } from '$lib/progress';
	import { formatNumber } from '$lib/ui/format';

	let { points, label, unit }: { points: SeriesPoint[]; label: string; unit: string } = $props();

	const W = 340;
	const H = 180;
	const L = 34;
	const R = 12;
	const TOP = 14;
	const BOTTOM = 28;
	const axis = H - BOTTOM;

	const lo = $derived(Math.floor(Math.min(...points.map((p) => p.low))));
	const hi = $derived(Math.max(Math.ceil(Math.max(...points.map((p) => p.high))), lo + 1));
	const ticks = $derived([hi, (lo + hi) / 2, lo]);
	const t0 = $derived(points[0]?.at ?? 0);
	const t1 = $derived(points[points.length - 1]?.at ?? 1);

	const px = (at: number) =>
		t1 === t0 ? (L + W - R) / 2 : L + ((at - t0) / (t1 - t0)) * (W - R - L);
	const py = (y: number) => axis - ((y - lo) / (hi - lo)) * (axis - TOP);

	const line = $derived(points.map((p) => `${px(p.at)},${py(p.y)}`).join(' '));
	const band = $derived(
		[
			...points.map((p) => `${px(p.at)},${py(p.high)}`),
			...[...points].reverse().map((p) => `${px(p.at)},${py(p.low)}`)
		].join(' ')
	);
	const last = $derived(points[points.length - 1]);
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label={label} data-testid="progress-chart">
	{#each ticks as t (t)}
		<line class="grid" x1={L} x2={W - R} y1={py(t)} y2={py(t)} />
		<text class="tick" x="0" y={py(t) + 4}>{formatNumber(t)}</text>
	{/each}
	{#if points.length > 1}
		<polygon class="band" points={band} data-testid="chart-band" />
		<polyline class="line" points={line} />
	{/if}
	{#each points as p (p.sessionId)}
		{#if p.record}
			<path
				class="record"
				data-testid="chart-record"
				d="M{px(p.at)} {py(p.y) - 8}L{px(p.at) + 8} {py(p.y)}L{px(p.at)} {py(p.y) + 8}L{px(p.at) -
					8} {py(p.y)}Z"
			/>
		{:else}
			<circle class="dot" cx={px(p.at)} cy={py(p.y)} r={p === last ? 5 : 3.5} />
		{/if}
	{/each}
	<text class="tick" x={L} y={H - 4} text-anchor="start">{points[0].label}</text>
	{#if points.length > 1}
		<text class="tick" x={W - R} y={H - 4} text-anchor="end">{last.label}</text>
	{/if}
</svg>
<p class="legend t-small dust">
	<span class="mark" aria-hidden="true">◆</span> record · bande bleue : variation habituelle ({unit})
</p>

<style>
	svg {
		display: block;
		width: 100%;
		height: auto;
		color: var(--bone);
	}
	.grid {
		stroke: var(--line);
	}
	.tick {
		font: 600 13px var(--f-mono);
		fill: var(--dust);
		text-transform: uppercase;
	}
	.band {
		fill: color-mix(in srgb, var(--coach) 22%, transparent);
	}
	.line {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linejoin: round;
	}
	.dot {
		fill: currentColor;
		stroke: var(--floor);
		stroke-width: 2;
	}
	.record {
		fill: var(--pr);
		stroke: var(--floor);
		stroke-width: 2;
	}
	.mark {
		color: var(--pr-text);
	}
</style>
