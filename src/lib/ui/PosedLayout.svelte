<script lang="ts">
	import type { Snippet } from 'svelte';
	import HazardBar from './HazardBar.svelte';
	import { providePosture } from './posture';

	let {
		context,
		main,
		footer,
		hazard = true,
		header
	}: {
		/** Top zone, 40 px: exercise name, set number. */
		context?: Snippet;
		/** Centre: one single number (240 px). */
		main: Snippet;
		/** Bottom: voice state + one line. */
		footer?: Snippet;
		/** Hatched band on top; pass false when the page layout already draws one. */
		hazard?: boolean;
		/** Optional session header slot above the context. */
		header?: Snippet;
	} = $props();

	providePosture(() => true);
</script>

<div class="posedl" data-testid="posed-layout">
	{#if hazard}<HazardBar />{/if}
	{@render header?.()}
	<div class="grid">
		<div class="ctx">{@render context?.()}</div>
		<div class="main">{@render main()}</div>
		<div class="foot">{@render footer?.()}</div>
	</div>
</div>

<style>
	.posedl {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		background: var(--posed);
		transition: background-color var(--d-3);
	}
	.grid {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto 1fr auto;
		padding: var(--s-2) var(--pad) 0;
	}
	.ctx {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--s-3);
		min-height: 40px;
		font: var(--t-ctx);
		text-transform: uppercase;
	}
	/* Giant numbers size themselves with cqi against this container (see --posed-fit). */
	.main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: center;
		justify-items: center;
		text-align: center;
		min-height: 0;
		container-type: inline-size;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: var(--s-4);
		border-top: 1px solid var(--line);
		padding: var(--s-4) 0 var(--s-5);
	}
</style>
