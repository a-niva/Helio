<script lang="ts">
	import GhostDigits from './GhostDigits.svelte';
	import { usePosed } from './posture';

	let {
		value,
		state = 'counting',
		size,
		posedSize = 240
	}: {
		value: number;
		state?: 'ghost' | 'counting' | 'over';
		size?: 'huge' | 'large';
		/** Posed counter size setting: 240 ("Énorme", default) or 180 ("Grande"). */
		posedSize?: 240 | 180;
	} = $props();

	const posed = usePosed();
	const eff = $derived(size ?? (posed() ? 'huge' : 'large'));
	const digits = $derived(String(Math.abs(value)).length);
	// A 3-digit number shrinks so it still fits the usable width (DS-06b)
	const px = $derived(
		eff === 'huge' ? (digits >= 3 ? Math.round(posedSize * 0.75) : posedSize) : undefined
	);
</script>

<div
	class="counter {eff} {state} m-to-ok"
	data-testid="counter"
	data-state={state}
	data-size={eff}
	role="status"
	aria-live="off"
	aria-label={`${value} répétitions${state === 'ghost' ? ' prévues' : ''}`}
	style:--px={px ? `${px}px` : undefined}
>
	{#if eff === 'huge'}
		<!-- scoreboard: the count sits on two unlit "88" cells -->
		<GhostDigits text={String(value)} cells={2}>
			{#key value}
				<span class="n" class:pulse={state !== 'ghost'}>{value}</span>
			{/key}
		</GhostDigits>
	{:else}
		{#key value}
			<span class="n" class:pulse={state !== 'ghost'}>{value}</span>
		{/key}
	{/if}
	{#if state === 'ghost'}<span class="vc-planned">prévu</span>{/if}
</div>

<style>
	.counter {
		font-variant-numeric: tabular-nums;
		text-align: center;
	}
	/*
	 * cqi fit. Measured with a Playwright page (Big Shoulders Display Variable, weight 800,
	 * tabular-nums, 100 px): "10:00" is 191.4 px wide = 1.914 em, "120" = 1.186 em.
	 * To fit 5 glyphs in the container width W, size <= W / 1.914 = 52.2 cqi; k = 50 keeps a ~4 % margin.
	 * The two ghost cells ("88") are narrower than "10:00", so the same cap holds.
	 */
	.huge {
		font: var(--t-giant);
		font-size: min(var(--px, 240px), 50cqi);
	}
	.large {
		font: var(--t-huge);
	}
	/* Planned value: as legible as a counted one (read at 1.5 m), told apart by the caption */
	.ghost {
		color: var(--bone);
	}
	.vc-planned {
		display: block;
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		text-align: center;
	}
	.counting {
		color: var(--bone);
	}
	.over {
		color: var(--ok);
	}
	.n {
		display: inline-block;
	}
	.pulse {
		animation: m-pulse var(--d-2) var(--e-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.pulse {
			animation: none;
		}
	}
</style>
