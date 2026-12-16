<script lang="ts">
	import { formatDuration } from './format';
	import GhostDigits from './GhostDigits.svelte';
	import { usePosed } from './posture';

	let {
		remaining,
		total,
		label = 'Repos',
		note,
		posed
	}: {
		remaining: number;
		total: number;
		label?: string;
		note?: string;
		/** Posed posture: 8 px edge-of-screen bar + giant number. Defaults to the Posture context. */
		posed?: boolean;
	} = $props();

	const R = 111;
	const C = 2 * Math.PI * R;
	const ctx = usePosed();
	const isPosed = $derived(posed ?? ctx());
	const over = $derived(remaining < 0);
	// Last 10 s: --ok and a 1 -> 1.04 pulse each second (M-06)
	const ending = $derived(remaining >= 0 && remaining <= 10);
	const fraction = $derived(total > 0 ? Math.min(1, Math.max(0, remaining / total)) : 0);
	const time = $derived(over ? `+${formatDuration(-remaining)}` : formatDuration(remaining));
	const sub = $derived(
		note ? `repos ${note} ${formatDuration(total)}` : `sur ${formatDuration(total)}`
	);
	// Giant posed timer: GhostDigits gives every glyph the cell of its ghost "8", measured in Big
	// Shoulders 800 at 0.467 em (widest digits 0.48), ':' 0.24 and '+' 0.52. The cqi cap keeps the
	// whole string within 96 % of the width: 50 cqi up to "9:59", 44 for "10:00", 35 for "+10:00".
	const fit = $derived(
		Math.min(
			50,
			Math.floor(
				96 / [...time].reduce((w, c) => w + (c === ':' ? 0.24 : c === '+' ? 0.52 : 0.48), 0)
			)
		)
	);
</script>

<div
	class="ring"
	class:posed={isPosed}
	role="timer"
	aria-label={`${label} : ${time} restant sur ${formatDuration(total)}`}
	data-testid="rest-timer"
	data-ending={ending}
	data-posed={isPosed}
>
	{#if isPosed}
		<svg class="edge" viewBox="0 0 390 800" preserveAspectRatio="none" aria-hidden="true">
			<rect class="track" x="4" y="4" width="382" height="792" pathLength="1000" />
			<rect
				class="arc"
				class:ok={ending}
				x="4"
				y="4"
				width="382"
				height="792"
				pathLength="1000"
				stroke-dasharray="1000"
				stroke-dashoffset={1000 * (1 - fraction)}
			/>
		</svg>
		<div class="center">
			<span class="lbl">{label}</span>
			<span class="time giant" class:ok={ending} class:over style:--fit={`${fit}cqi`}>
				<GhostDigits text={time} live={ending ? 'm-ending' : ''} />
			</span>
			<span class="sub">{sub}</span>
		</div>
	{:else}
		<svg class="disc" width="240" height="240" viewBox="0 0 240 240" aria-hidden="true">
			<circle class="track" cx="120" cy="120" r={R} />
			<circle
				class="arc"
				class:ok={ending}
				cx="120"
				cy="120"
				r={R}
				stroke-dasharray={C}
				stroke-dashoffset={C * (1 - fraction)}
			/>
		</svg>
		<div class="center">
			<span class="lbl">{label}</span>
			<span class="time" class:ok={ending} class:over class:m-ending={ending}>{time}</span>
			<span class="sub">{sub}</span>
		</div>
	{/if}
</div>

<style>
	.ring {
		position: relative;
		width: 240px;
		height: 240px;
	}
	.disc {
		transform: rotate(-90deg);
		display: block;
	}
	svg :global(circle),
	svg :global(rect) {
		fill: none;
	}
	.disc .track {
		stroke: var(--timer-track);
		stroke-width: 18;
	}
	.disc .arc {
		stroke: var(--timer);
		stroke-width: 18;
		transition: stroke-dashoffset 1s linear;
	}
	.arc.ok {
		stroke: var(--ok);
	}
	.center {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		text-align: center;
	}
	.lbl {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.time {
		font: var(--t-value);
		font-variant-numeric: tabular-nums;
		margin-top: var(--s-1);
	}
	.time.ok {
		color: var(--ok);
	}
	.time.over {
		color: var(--dust);
		font-size: 64px;
	}
	.sub {
		font: var(--t-data);
		color: var(--dust);
	}
	.posed .sub {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}

	/* Posed: bar along the screen edge, number fills the centre zone */
	.ring.posed {
		position: static;
		width: auto;
		height: auto;
		display: block;
	}
	.edge {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.edge .track {
		stroke: var(--timer-track);
		stroke-width: 8;
	}
	.edge .arc {
		stroke: var(--timer);
		stroke-width: 8;
		transition: stroke-dashoffset 1s linear;
	}
	.edge .arc.ok {
		stroke: var(--ok);
	}
	.posed .center {
		position: static;
		inset: auto;
	}
	/* cqi cap from --fit (see the script): the ghost cells of "8:88" fit in 50 cqi with margin;
	   longer strings get a smaller cap so they never clip. */
	.time.giant {
		display: block;
		font-size: min(200px, var(--fit, 50cqi));
		line-height: 0.85;
		margin-top: var(--s-2);
	}
	.time.giant.over {
		font-size: min(160px, var(--fit, 40cqi));
	}

	@media (prefers-reduced-motion: reduce) {
		.disc .arc,
		.edge .arc {
			transition: none;
		}
	}
</style>
