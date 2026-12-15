<script lang="ts">
	import { usePosed } from './posture';

	let {
		value,
		state = 'counting',
		size
	}: {
		value: number;
		state?: 'ghost' | 'counting' | 'over';
		size?: 'huge' | 'large';
	} = $props();

	const posed = usePosed();
	const eff = $derived(size ?? (posed() ? 'huge' : 'large'));
</script>

<div
	class="counter {eff} {state}"
	data-state={state}
	data-size={eff}
	role="status"
	aria-live="off"
	aria-label={`${value} répétitions${state === 'ghost' ? ' prévues' : ''}`}
>
	{#key value}
		<span class="n" class:pulse={state !== 'ghost'}>{value}</span>
	{/key}
</div>

<style>
	.counter {
		font-family: var(--f-display);
		font-weight: 800;
		line-height: 0.85;
		font-variant-numeric: tabular-nums;
		text-align: center;
	}
	.huge {
		font-size: 250px;
	}
	.large {
		font-size: 120px;
	}
	.ghost {
		color: var(--mute);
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
		animation: pulse 120ms ease-out;
	}
	@keyframes pulse {
		from {
			transform: scale(1.12);
		}
		to {
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pulse {
			animation: none;
		}
	}
</style>
