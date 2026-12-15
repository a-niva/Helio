<script lang="ts">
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
	style:font-size={px ? `${px}px` : undefined}
>
	{#key value}
		<span class="n" class:pulse={state !== 'ghost'}>{value}</span>
	{/key}
</div>

<style>
	.counter {
		font-variant-numeric: tabular-nums;
		text-align: center;
	}
	.huge {
		font: var(--t-giant);
	}
	.large {
		font: var(--t-huge);
	}
	.ghost {
		color: var(--dust);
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
