<script lang="ts">
	import type { Posture } from '$lib/domain';
	import SetInHand from './SetInHand.svelte';

	/**
	 * Extension point for L9: the hands-free screen (`SetPosed.svelte`) is rendered here when
	 * `posture === 'posed'`; both read and drive the same session controller.
	 */
	let { posture = 'hand' }: { posture?: Posture } = $props();
</script>

<div class="set-screen" data-posture={posture}>
	<SetInHand />
</div>

<style>
	.set-screen {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
</style>
