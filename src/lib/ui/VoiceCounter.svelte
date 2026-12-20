<script lang="ts">
	import { untrack } from 'svelte';
	import GhostDigits from './GhostDigits.svelte';
	import { usePosed } from './posture';

	let {
		value,
		state: mode = 'counting',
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

	// Festive pop + ripple (vision v4 §6) each time a counted value changes, never on the planned
	// value ("prévu") and never on the first paint.
	let pops = $state(0);
	let prev = untrack(() => ({ value, mode }));
	$effect.pre(() => {
		const next = { value, mode };
		untrack(() => {
			if (next.mode !== 'ghost' && (next.value !== prev.value || prev.mode === 'ghost')) pops++;
			prev = next;
		});
	});
	const popping = $derived(pops > 0 && mode !== 'ghost');
</script>

<div
	class="counter {eff} {mode} m-to-ok"
	data-testid="counter"
	data-state={mode}
	data-size={eff}
	role="status"
	aria-live="off"
	aria-label={`${value} répétitions${mode === 'ghost' ? ' prévues' : ''}`}
	style:--px={px ? `${px}px` : undefined}
>
	{#if eff === 'huge'}
		<!-- scoreboard: the count sits on two unlit "88" cells -->
		{#key pops}
			<GhostDigits text={String(value)} cells={2} live={popping ? 'n m-count-pop' : 'n'}>
				{#if popping}<span class="vc-ripple m-ripple" aria-hidden="true"></span>{/if}
			</GhostDigits>
		{/key}
	{:else}
		{#key value}
			<span class="n" class:pulse={mode !== 'ghost'}>{value}</span>
		{/key}
	{/if}
	{#if mode === 'ghost'}<span class="vc-planned">objectif</span>{/if}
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
	/* The ring is centred on the lit digits (inside the live layer of GhostDigits) */
	.vc-ripple {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.1em;
		aspect-ratio: 1;
		translate: -50% -50%;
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
