<script lang="ts">
	import type { SeriesPoint } from '$lib/progress';
	import { formatNumber } from '$lib/ui/format';
	import { bestPointIndex, niceAxis } from '$lib/ui/chart';

	let { points, label, unit }: { points: SeriesPoint[]; label: string; unit: string } = $props();

	const W = 340;
	const H = 180;
	const L = 34;
	const R = 12;
	const TOP = 14;
	const BOTTOM = 28;
	const axis = H - BOTTOM;

	const axisY = $derived(
		niceAxis(Math.min(...points.map((p) => p.low)), Math.max(...points.map((p) => p.high)))
	);
	const lo = $derived(axisY.min);
	const hi = $derived(axisY.max);
	const ticks = $derived(axisY.ticks);
	// the diamond marks the best point of the displayed series only
	const bestIdx = $derived(bestPointIndex(points.map((p) => p.y)));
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
	// the band is only drawn (and named in the legend) when the usual range has some width
	const hasBand = $derived(points.length > 1 && points.some((p) => p.high > p.low));
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label={label} data-testid="progress-chart">
	{#each ticks as t (t)}
		<line class="grid" x1={L} x2={W - R} y1={py(t)} y2={py(t)} />
		<text class="tick" x="0" y={py(t) + 4}>{formatNumber(t)}</text>
	{/each}
	{#if hasBand}
		<polygon class="band" points={band} data-testid="chart-band" />
	{/if}
	{#if points.length > 1}
		<polyline class="line" points={line} />
	{/if}
	{#each points as p, i (p.sessionId)}
		{#if i === bestIdx}
			<path
				class="record"
				data-testid="chart-record"
				d="M{px(p.at)} {py(p.y) - 8}L{px(p.at) + 8} {py(p.y)}L{px(p.at)} {py(p.y) + 8}L{px(p.at) -
					8} {py(p.y)}Z"
			/>
		{:else}
			<circle class="dot" cx={px(p.at)} cy={py(p.y)} r="4" />
		{/if}
	{/each}
	<text class="tick" x={L} y={H - 4} text-anchor="start">{points[0].label}</text>
	{#if points.length > 1}
		<text class="tick" x={W - R} y={H - 4} text-anchor="end">{last.label}</text>
	{/if}
</svg>
<p class="legend t-small dust">
	<span class="mark" aria-hidden="true">◆</span> record{#if hasBand}&nbsp;· bande bleue&nbsp;:
		variation habituelle ({unit}){/if}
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
		fill: color-mix(in srgb, var(--coach) 14%, transparent);
	}
	.line {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linejoin: round;
	}
	.dot {
		fill: var(--dust);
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
