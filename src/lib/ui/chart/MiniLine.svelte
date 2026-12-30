<script lang="ts">
	import { formatNumber } from '$lib/ui/format';
	import { bestPointIndex, diamondPath } from '$lib/ui/chart';

	let {
		values,
		label,
		reference,
		unit = '',
		highlightBest = true
	}: {
		values: number[];
		label: string;
		/** Reference level drawn as a thin line (kept inside the scale). */
		reference?: number;
		/** Suffix of the two scale labels ("%"). */
		unit?: string;
		/** Red diamond on the best point: only for series where the best is a record. */
		highlightBest?: boolean;
	} = $props();

	const H = 56;
	const PAD = 7;
	const CHAR_W = 8;
	let width = $state(0);
	const W = $derived(width || 300);
	const n = $derived(values.length);
	const lo = $derived(n ? Math.min(...values, reference ?? Infinity) : 0);
	const hi = $derived(n ? Math.max(...values, reference ?? -Infinity) : 1);
	const text = (v: number) => `${formatNumber(v)}${unit}`;
	const G = $derived(12 + Math.max(text(lo).length, text(hi).length) * CHAR_W);
	const best = $derived(bestPointIndex(values));
	const px = (i: number) => (n > 1 ? G + (i / (n - 1)) * (W - G - PAD) : (G + W) / 2);
	const py = (v: number) => (hi === lo ? H / 2 : H - PAD - ((v - lo) / (hi - lo)) * (H - 2 * PAD));
	const line = $derived(values.map((v, i) => `${px(i)},${py(v)}`).join(' '));
	// a filled area under an axis that does not start at 0 overstates the progress
	const area = $derived(
		n > 1 && lo === 0 && hi > 0 ? `${px(0)},${py(0)} ${line} ${px(n - 1)},${py(0)}` : ''
	);
</script>

<div class="ml" bind:clientWidth={width}>
	<svg viewBox="0 0 {W} {H}" role="img" aria-label={label} data-testid="mini-line">
		{#if n > 0}
			<text class="ml-lab" x="0" y="13">{text(hi)}</text>
			{#if hi !== lo}<text class="ml-lab" x="0" y={H - 1}>{text(lo)}</text>{/if}
			{#if reference !== undefined}
				<line
					class="ml-ref"
					x1={G}
					x2={W - PAD}
					y1={py(reference)}
					y2={py(reference)}
					data-testid="mini-line-ref"
				/>
			{/if}
			{#if n > 1}
				{#if area}<polygon class="ml-area" points={area} />{/if}
				<polyline class="ml-line" points={line} />
			{/if}
			{#if highlightBest && best !== n - 1 && n > 1}
				<path class="ml-best" d={diamondPath(px(best), py(values[best]), 6)} />
			{/if}
			<circle
				class:ml-best={highlightBest && best === n - 1 && n > 1}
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
	.ml-ref {
		stroke: var(--line);
		stroke-width: 1;
		shape-rendering: crispEdges;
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
