<script lang="ts">
	import { formatNumber } from '$lib/ui/format';
	import { bestPointIndex, diamondPath } from '$lib/ui/chart';

	let { values, label }: { values: number[]; label: string } = $props();

	const H = 56;
	const PAD = 7;
	const CHAR_W = 8;
	let width = $state(0);
	const W = $derived(width || 300);
	const n = $derived(values.length);
	const lo = $derived(n ? Math.min(...values) : 0);
	const hi = $derived(n ? Math.max(...values) : 1);
	const G = $derived(12 + Math.max(formatNumber(lo).length, formatNumber(hi).length) * CHAR_W);
	const best = $derived(bestPointIndex(values));
	const px = (i: number) => (n > 1 ? G + (i / (n - 1)) * (W - G - PAD) : (G + W) / 2);
	const py = (v: number) => (hi === lo ? H / 2 : H - PAD - ((v - lo) / (hi - lo)) * (H - 2 * PAD));
	const line = $derived(values.map((v, i) => `${px(i)},${py(v)}`).join(' '));
	const area = $derived(n > 1 ? `${px(0)},${H} ${line} ${px(n - 1)},${H}` : '');
</script>

<div class="ml" bind:clientWidth={width}>
	<svg viewBox="0 0 {W} {H}" role="img" aria-label={label} data-testid="mini-line">
		{#if n > 0}
			<text class="ml-lab" x="0" y="13">{formatNumber(hi)}</text>
			{#if hi !== lo}<text class="ml-lab" x="0" y={H - 1}>{formatNumber(lo)}</text>{/if}
			{#if n > 1}
				<polygon class="ml-area" points={area} />
				<polyline class="ml-line" points={line} />
			{/if}
			{#if best !== n - 1 && n > 1}
				<path class="ml-best" d={diamondPath(px(best), py(values[best]), 6)} />
			{/if}
			<circle
				class:ml-best={best === n - 1 && n > 1}
				class="ml-dot"
				cx={px(n - 1)}
				cy={py(values[n - 1])}
				r="4"
			/>
		{/if}
	</svg>
</div>

<style>
	.ml svg {
		display: block;
		width: 100%;
		height: 56px;
		overflow: visible;
	}
	.ml-lab {
		font: var(--t-label);
		font-variant-numeric: tabular-nums;
		fill: var(--dust);
	}
	.ml-area {
		fill: color-mix(in srgb, var(--bone) 10%, transparent);
	}
	.ml-line {
		fill: none;
		stroke: var(--bone);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.ml-dot {
		fill: var(--bone);
		stroke: var(--floor);
		stroke-width: 2;
	}
	.ml-best {
		fill: var(--pr);
		stroke: var(--floor);
		stroke-width: 2;
	}
</style>
