<script lang="ts">
	import { Button, MicIndicator } from '$lib/ui';
	import { getHandsFree } from './live.svelte';

	let { hint }: { hint: string } = $props();

	const hf = getHandsFree();
</script>

<div class="vf" data-testid="voice-footer">
	<div class="mic">
		<MicIndicator
			state={hf.indicator}
			text={hf.indicatorText}
			level={hf.voice?.level ?? 0}
			{hint}
		/>
	</div>
	{#if hf.forced}
		<Button variant="ghost" testid="hand-mode" onclick={() => hf.releaseForced()}>En main</Button>
	{/if}
</div>

<style>
	.vf {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.mic {
		flex: 1;
		min-width: 0;
	}
</style>
