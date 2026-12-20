<!--
  Card (UI-HIERARCHIE.md R3): only for a part set apart from the lists, e.g. the main state of a
  screen (Plan's cycle). kicker? (mono label, icon? before it), then the children (a hero value in
  .card-hero, a bar, a note…). Never a card in a card, never a card around a plain list.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from '../Icon.svelte';
	let {
		kicker,
		icon,
		label,
		testid,
		children
	}: {
		kicker?: string;
		icon?: IconName;
		/** Accessible name of the region (defaults to the kicker). */
		label?: string;
		testid?: string;
		children: Snippet;
	} = $props();
</script>

<section class="card" data-testid={testid} aria-label={label ?? kicker}>
	{#if kicker}
		<p class="card-kicker">
			{#if icon}<Icon name={icon} size={18} />{/if}{kicker}
		</p>
	{/if}
	{@render children()}
</section>

<style>
	.card {
		padding: var(--s-4);
		background: var(--slab);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
	}
	.card-kicker {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		margin: 0 0 var(--s-2);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	/* the one hero value of a screen (R1) */
	.card :global(.card-hero) {
		font: var(--t-ctx);
		text-transform: uppercase;
	}
</style>
