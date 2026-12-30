<script lang="ts">
	import { Button, MicIndicator } from '$lib/ui';
	import { getHandsFree } from './live.svelte';

	/** `hint` goes with the listening mic; `touch` is the finger-only instruction. */
	let { hint, touch }: { hint: string; touch: string } = $props();

	const hf = getHandsFree();
</script>

<div class="vf" data-testid="voice-footer">
	<div class="mic">
		{#if hf.listening || hf.indicator === 'unavailable'}
			<MicIndicator
				state={hf.indicator}
				text={hf.indicatorText}
				level={hf.voice?.level ?? 0}
				hint={hf.listening ? hint : touch}
			/>
		{:else}
			<p class="press" data-testid="touch-hint">{touch}</p>
		{/if}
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
	/* no voice: the press is the only way, so it reads from afar */
	.press {
		font: var(--t-ctx);
		text-transform: uppercase;
		text-align: center;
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
