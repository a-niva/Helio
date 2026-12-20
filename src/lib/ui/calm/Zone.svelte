<!--
  Calm-screen section (UI-HIERARCHIE.md R1-R2).
  Props: label? (section title: icon in the lead column + display 24, --bone), icon?, aside? (snippet
  at the right of the title: a count, a goal, a small action), kicker? (true: the label is a small
  mono kicker instead, for sheets and dense pickers), testid?, children (usually ListRow items).
  No card, no rule: a section is delimited by its title and the space above it (--gap-section).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from '../Icon.svelte';
	let {
		label,
		icon,
		aside,
		kicker = false,
		testid,
		children
	}: {
		label?: string;
		icon?: IconName;
		aside?: Snippet;
		kicker?: boolean;
		testid?: string;
		children: Snippet;
	} = $props();
</script>

<section class="cz" class:kicker data-testid={testid} aria-label={label}>
	{#if label || aside}
		<div class="cz-head">
			{#if label}<h2 class="cz-label">
					{#if icon}<Icon name={icon} size={kicker ? 18 : 24} />{/if}{label}
				</h2>{/if}
			{#if aside}<div class="cz-aside">{@render aside()}</div>{/if}
		</div>
	{/if}
	<div class="cz-body">{@render children()}</div>
</section>

<style>
	.cz:not(:first-child) {
		margin-top: var(--gap-section);
	}
	.cz-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-3);
		margin-bottom: var(--s-1);
	}
	/* N2: the icon hangs in the lead column, the title stands out of the rows' text column */
	.cz-label {
		margin: 0;
		display: inline-flex;
		align-items: center;
		gap: calc(var(--lead) - 24px + var(--lead-gap));
		font: var(--t-section);
		text-transform: uppercase;
		color: var(--bone);
	}
	.kicker .cz-label {
		gap: var(--s-2);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		color: var(--dust);
	}
	.kicker:not(:first-child) {
		margin-top: var(--gap-out);
	}
	.cz-aside {
		font: var(--t-small);
		color: var(--dust);
	}
	.cz-aside :global(b) {
		font: 800 20px/1 var(--f-num);
		color: var(--bone);
	}
</style>
