<script lang="ts">
	import { Banner } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';
	import { getHandsFree } from './live.svelte';

	const hf = getHandsFree();
</script>

{#if hf.offline}
	<Banner variant="warning" testid="voice-banner">{STR['L-12']}</Banner>
{:else if hf.recovered}
	<Banner testid="voice-banner">{STR['L-13']}</Banner>
{/if}
