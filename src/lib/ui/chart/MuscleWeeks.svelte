<script lang="ts">
	import type { MuscleWeeks } from '$lib/progress';
	import { columnPath, columnWidth, nearestIndex, stepIndex } from '$lib/ui/chart';
	import { formatShortDate } from '$lib/progress/dates';

	let {
		data,
		label,
		testid = 'muscle-weeks'
	}: {
		data: MuscleWeeks;
		/** Accessible name ("Pectoraux, séries par semaine"). */
		label: string;
		testid?: string;
	} = $props();

	const H = 120;
	const TOP = 18;
	const GAP = 2;
	const RIGHT = 64;
	let width = $state(0);
	let active = $state(-1);
	const W = $derived(width || 300);
	const n = $derived(data.weeks.length);
	const plotW = $derived(W - RIGHT);
	const cw = $derived(columnWidth(n, plotW, GAP, 24));
	const used = $derived(n * cw + Math.max(0, n - 1) * GAP);
	const py = (v: number) => H - (v / data.max) * (H - TOP);
	const cx = (i: number) => i * (cw + GAP);
	const centers = $derived(data.weeks.map((_, i) => cx(i) + cw / 2));
	const sel = $derived(active >= 0 && active < n ? data.weeks[active] : null);
	const showValues = $derived(cw >= 18);

	let el = $state<HTMLDivElement>();
	let down = false;
	function at(clientX: number) {
		active = nearestIndex(centers, clientX - el!.getBoundingClientRect().left);
	}
	function onkeydown(e: KeyboardEvent) {
		const next = stepIndex(active, n, e.key);
		if (next !== null) {
			e.preventDefault();
			active = next;
		} else if (e.key === 'Escape') active = -1;
	}
</script>

<div class="mw" data-testid={testid}>
	<div
		class="mw-plot"
		bind:this={el}
		bind:clientWidth={width}
		role="slider"
		tabindex="0"
		aria-label={`${label}. Utilise les flèches pour lire chaque semaine.`}
		aria-valuemin={1}
		aria-valuemax={Math.max(1, n)}
		aria-valuenow={active >= 0 ? active + 1 : n}
		aria-valuetext={sel?.text ?? label}
		onpointerdown={(e) => {
			down = true;
			at(e.clientX);
		}}
		onpointermove={(e) => {
			if (down || e.pointerType === 'mouse') at(e.clientX);
		}}
		onpointerup={() => (down = false)}
		onpointercancel={() => (down = false)}
		{onkeydown}
	>
		<svg viewBox="0 0 {W} {H + 18}" aria-hidden="true">
			<text class="mw-unit" x="0" y="10">séries&nbsp;/&nbsp;sem.</text>
			<rect
				class="mw-zone"
				x="0"
				y={py(data.upper)}
				width={used + 6}
				height={py(data.target) - py(data.upper)}
				data-testid="muscle-zone"
			/>
			<text class="mw-lab" x={used + 10} y={py(data.upper) + 4}>{data.upper}</text>
			<text class="mw-lab" x={used + 10} y={py(data.target) + 4}>{data.target}</text>
			<text class="mw-lab zone" x={used + 28} y={(py(data.upper) + py(data.target)) / 2 + 4}>
				cible
			</text>
			{#each data.weeks as w, i (w.start)}
				{#if w.sets > 0}
					<path
						class="mw-col"
						class:dim={active >= 0 && i !== active}
						d={columnPath(cx(i), cw, py(w.sets), H, 3)}
						data-testid="muscle-week"
					/>
				{:else}
					<rect class="mw-stub" x={cx(i)} y={H - 2} width={cw} height="2" />
				{/if}
				{#if showValues && w.sets > 0}
					<text class="mw-val" x={cx(i) + cw / 2} y={py(w.sets) - 4} text-anchor="middle">
						{w.sets}
					</text>
				{/if}
			{/each}
			<line class="mw-base" x1="0" x2={used + 6} y1={H + 0.5} y2={H + 0.5} />
			{#if n > 0}
				<text class="mw-lab" x={cx(0)} y={H + 15}>{formatShortDate(data.weeks[0].start)}</text>
			{/if}
			{#if n > 3}
				<text class="mw-lab" x={used} y={H + 15} text-anchor="end">
					{formatShortDate(data.weeks[n - 1].start)}
				</text>
			{/if}
		</svg>
	</div>
	<p class="mw-read" aria-live="polite" data-testid={`${testid}-readout`}>
		{sel?.text ?? 'Touche une semaine pour la lire.'}
	</p>
</div>

<style>
	.mw {
		display: grid;
		gap: var(--s-2);
		margin-bottom: var(--s-3);
	}
	.mw-plot {
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		cursor: crosshair;
		border-radius: var(--r-1);
	}
	.mw-plot:focus-visible {
		outline: 2px solid var(--coach);
		outline-offset: 4px;
	}
	svg {
		display: block;
		width: 100%;
		height: 138px;
		overflow: visible;
	}
	.mw-zone {
		fill: var(--slab-2);
	}
	.mw-col {
		fill: var(--bone);
		transition: opacity var(--d-2);
	}
	.mw-col.dim {
		opacity: 0.45;
	}
	.mw-stub {
		fill: var(--line);
	}
	.mw-base {
		stroke: var(--line);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	.mw-unit,
	.mw-lab,
	.mw-val {
		font: var(--t-label);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		fill: var(--dust);
	}
	.mw-val {
		fill: var(--bone);
	}
	.mw-read {
		font: var(--t-small);
		color: var(--dust);
		min-height: 1.4em;
	}
</style>
