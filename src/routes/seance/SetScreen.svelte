<script lang="ts">
	import type { Posture } from '$lib/domain';
	import { VT_NAMES } from '$lib/ui/motion';
	import SetInHand from './SetInHand.svelte';
	import SetPosed from './posee/SetPosed.svelte';
	import { getHandsFree } from './posee/live.svelte';

	/** Overrides the detected posture (tests, previews); by default the sensor decides (L9). */
	let { posture: forced }: { posture?: Posture } = $props();

	const hf = getHandsFree();
	const posture = $derived(forced ?? hf.posture);
</script>

<div
	class="set-screen"
	data-posture={posture}
	style:--vt-hand-body={VT_NAMES.handBody}
	style:--vt-hand-dock={VT_NAMES.handDock}
>
	{#if posture === 'posed'}
		<SetPosed />
	{:else}
		<SetInHand />
	{/if}
</div>

<style>
	.set-screen {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
	/* M-05: what is only for the hand leaves 16 px downwards while the counter grows */
	.set-screen :global(.scroll) {
		view-transition-name: var(--vt-hand-body);
	}
	.set-screen :global(.dock) {
		view-transition-name: var(--vt-hand-dock);
	}
	:global(::view-transition-old(hand-body)),
	:global(::view-transition-old(hand-dock)) {
		animation: -global-hand-out var(--d-3) var(--e-out) both;
	}
	@keyframes -global-hand-out {
		to {
			opacity: 0;
			transform: translateY(16px);
		}
	}
	@keyframes -global-hand-fade {
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(::view-transition-old(hand-body)),
		:global(::view-transition-old(hand-dock)) {
			animation: -global-hand-fade var(--d-2) linear both;
		}
	}
</style>
