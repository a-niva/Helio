<!--
  Calm-screen zone (vision v4 §5.9): a ruled section with an optional mono label.
  Props: label? (uppercase mono, --dust), icon? (pictogram before the label), aside? (snippet at the right of the label row,
  e.g. a count or a small action), testid?, children (usually ListRow items).
  No card, no fill: zones are separated by a 1 px --line rule above them.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from '../Icon.svelte';
	let {
		label,
		icon,
		aside,
		testid,
		children
	}: {
		label?: string;
		icon?: IconName;
		aside?: Snippet;
		testid?: string;
		children: Snippet;
	} = $props();
</script>

<section class="cz" data-testid={testid} aria-label={label}>
	{#if label || aside}
		<div class="cz-head">
			{#if label}<h2 class="cz-label">
					{#if icon}<Icon name={icon} size={18} />{/if}{label}
				</h2>{/if}
			{#if aside}<div class="cz-aside">{@render aside()}</div>{/if}
		</div>
	{/if}
	<div class="cz-body">{@render children()}</div>
</section>

<style>
	.cz {
		border-top: 1px solid var(--line);
		padding-top: var(--s-4);
	}
	.cz + :global(.cz) {
		margin-top: var(--gap-out);
	}
	.cz-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--s-3);
		margin-bottom: var(--s-2);
	}
	.cz-label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		margin: 0;
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
	}
	/* The next zone's rule closes this one: no second line under the last row */
	.cz-body > :global(:last-child) {
		border-bottom: 0;
	}
	.cz-aside {
		font: var(--t-small);
		color: var(--dust);
	}
</style>
