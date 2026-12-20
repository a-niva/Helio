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
		<!-- Fixed width: a full-width button squeezed the voice hint to one letter per line -->
		<div class="hand">
			<Button variant="ghost" testid="hand-mode" onclick={() => hf.releaseForced()}>
				Reprendre en main
			</Button>
		</div>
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
	.hand {
		flex: none;
		max-width: 50%;
	}
	/* hints may wrap, at --t-small at least, instead of being cut */
	.mic :global(.hint) {
		font: var(--t-small);
		letter-spacing: normal;
		text-transform: none;
		white-space: normal;
		overflow-wrap: anywhere;
	}
</style>
