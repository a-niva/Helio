<script lang="ts" module>
	export interface WeekColumn {
		key: string;
		value: number;
		current: boolean;
		/** Accepted deload week: hatched at 45 degrees in the detailed view. */
		deload?: boolean;
		/** Accessible text of the week ("Semaine du 7 déc. : 3 séances, au rythme"). */
		text: string;
	}
</script>

<script lang="ts">
	import { columnPath, columnWidth, nearestIndex, stepIndex } from '$lib/ui/chart';

	let {
		columns,
		goal,
		label,
		size = 'mini',
		testid = 'week-columns'
	}: {
		/** Oldest week first. */
		columns: WeekColumn[];
		/** Sessions per week aimed at: the line. */
		goal: number;
		label: string;
		/** mini: 56 px card chart; full: 160 px, readable week by week (pointer and arrows). */
		size?: 'mini' | 'full';
		testid?: string;
	} = $props();

	const hatch = $derived(size === 'full' && columns.some((c) => c.deload));
	const hatchId = $derived(`${testid}-hatch`);
	const H = $derived(size === 'mini' ? 56 : 160);
	const TOP = 6;
	const GAP = 2;
	const LABEL_W = 92;
	let width = $state(0);
	let active = $state(-1);
	const W = $derived(width || 300);
	const n = $derived(columns.length);
	const plotW = $derived(W - LABEL_W);
	const cw = $derived(columnWidth(n, plotW, GAP, 24));
	const used = $derived(n * cw + Math.max(0, n - 1) * GAP);
	// headroom above the goal line, so a week at the goal does not fill the whole height
	const ymax = $derived(Math.max(goal * 1.4, 1, ...columns.map((c) => c.value)));
	const py = (v: number) => H - (v / ymax) * (H - TOP);
	const cx = (i: number) => i * (cw + GAP);
	const goalY = $derived(Math.round(py(goal)) + 0.5);
	const centers = $derived(columns.map((_, i) => cx(i) + cw / 2));
	const sel = $derived(active >= 0 && active < n ? columns[active] : null);

	let el = $state<HTMLDivElement>();
	let down = false;
	function at(clientX: number) {
		const r = el!.getBoundingClientRect();
		active = nearestIndex(centers, clientX - r.left);
	}
	function onkeydown(e: KeyboardEvent) {
		const next = stepIndex(active, n, e.key);
		if (next !== null) {
			e.preventDefault();
			active = next;
		} else if (e.key === 'Escape') active = -1;
	}
</script>

{#snippet plot()}
	<svg viewBox="0 0 {W} {H}" aria-hidden="true" data-testid={testid}>
		{#if hatch}
			<defs>
				<pattern
					id={hatchId}
					width="6"
					height="6"
					patternUnits="userSpaceOnUse"
					patternTransform="rotate(45)"
				>
					<rect width="6" height="6" class="wc-hatch-bg" />
					<line x1="0" y1="0" x2="0" y2="6" class="wc-hatch-line" />
				</pattern>
			</defs>
		{/if}
		{#each columns as c, i (c.key)}
			{@const x = cx(i)}
			{#if c.current}
				<rect
					class="wc-now"
					x={x + 1}
					y={py(Math.max(goal, c.value)) + 1}
					width={cw - 2}
					height={H - py(Math.max(goal, c.value)) - 1}
					rx="3"
				/>
			{/if}
			{#if c.value > 0}
				<path
					class="wc-col"
					class:hatch={hatch && c.deload}
					class:on={i === active}
					class:dim={active >= 0 && i !== active}
					d={columnPath(x, cw, py(c.value), H, 4)}
					fill={hatch && c.deload ? `url(#${hatchId})` : undefined}
				/>
			{:else if hatch && c.deload}
				<path
					class="wc-col hatch"
					class:dim={active >= 0 && i !== active}
					d={columnPath(x, cw, H - 8, H, 3)}
					fill={`url(#${hatchId})`}
				/>
			{:else if !c.current && size === 'full'}
				<rect
					class="wc-zero"
					class:dim={active >= 0 && i !== active}
					x={x + 1}
					y={py(goal) + 1}
					width={Math.max(1, cw - 2)}
					height={H - py(goal) - 1}
					rx="2"
				/>
			{:else if !c.current}
				<rect class="wc-stub" {x} y={H - 2} width={cw} height="2" />
			{/if}
		{/each}
		<line class="wc-goal" x1="0" x2={used + 6} y1={goalY} y2={goalY} />
		<text class="wc-lab" x={used + 10} y={goalY + 5}>objectif&nbsp;{goal}</text>
	</svg>
{/snippet}

{#if size === 'mini'}
	<div class="wc mini" bind:clientWidth={width} role="img" aria-label={label}>
		{@render plot()}
	</div>
{:else}
	<div class="wc-wrap">
		<div
			class="wc full"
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
			{@render plot()}
		</div>
		<p class="wc-read" aria-live="polite" data-testid={`${testid}-readout`}>
			{sel?.text ?? 'Touche une semaine pour la lire.'}
		</p>
	</div>
{/if}

<style>
	.wc svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.mini svg {
		height: 56px;
	}
	.full svg {
		height: 160px;
	}
	.full {
		touch-action: pan-y;
		cursor: crosshair;
		user-select: none;
		-webkit-user-select: none;
		border-radius: var(--r-1);
	}
	.full:focus-visible {
		outline: 2px solid var(--coach);
		outline-offset: 4px;
	}
	.wc-wrap {
		display: grid;
		gap: var(--s-3);
	}
	.wc-col {
		fill: var(--bone);
		transition: opacity var(--d-2);
	}
	.wc-col.dim {
		opacity: 0.45;
	}
	.wc-hatch-bg {
		fill: var(--floor);
	}
	.wc-hatch-line {
		stroke: var(--dust);
		stroke-width: 2;
	}
	.wc-col.hatch {
		stroke: var(--dust);
		stroke-width: 1;
	}
	.wc-now {
		fill: none;
		stroke: var(--bone);
		stroke-width: 2;
	}
	.wc-zero {
		fill: none;
		stroke: var(--line);
		stroke-width: 2;
		transition: opacity var(--d-2);
	}
	.wc-zero.dim {
		opacity: 0.45;
	}
	.wc-stub {
		fill: var(--line);
	}
	.wc-goal {
		stroke: var(--dust);
		stroke-width: 2;
	}
	.wc-lab {
		font: var(--t-label);
		fill: var(--dust);
	}
	.wc-read {
		font: var(--t-small);
		color: var(--dust);
		min-height: 1.4em;
	}
</style>
