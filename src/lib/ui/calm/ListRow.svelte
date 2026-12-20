<!--
  Calm-screen list row (vision v4 §4, §5.9). One line of a Zone.
  Props:
    title      main text (Archivo 600, one line with ellipsis unless wrap=true)
    sub?       secondary line (--t-small, --dust, up to 2 lines)
    value?     right-aligned figure or short text (Big Shoulders 800, 22 px, tabular)
    href?      renders a link (pass a resolve()d path); onclick? renders a button; neither: a static row
    chevron?   trailing ›, default true for href/onclick rows
    trailing?  snippet replacing value/chevron (switch, chip, small button)
    wrap?      let the title wrap (default false)
    icon?      leading pictogram (IconName), 24 px, --dust
    testid?, label? (accessible name override), subTestid? (test id on the sub line)
  Min height 56 px, 1 px --line rule below. The pressed overlay comes from press.css.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from '../Icon.svelte';

	let {
		title,
		sub,
		value,
		href,
		onclick,
		chevron,
		trailing,
		lead,
		wrap = false,
		icon,
		testid,
		label,
		subTestid
	}: {
		title: string;
		sub?: string;
		value?: string;
		href?: string;
		onclick?: (e: MouseEvent) => void;
		chevron?: boolean;
		trailing?: Snippet;
		/** Leading content in the icon column (e.g. a day), instead of `icon`. */
		lead?: Snippet;
		wrap?: boolean;
		icon?: IconName;
		testid?: string;
		label?: string;
		subTestid?: string;
	} = $props();

	const interactive = $derived(!!href || !!onclick);
	const showChevron = $derived(chevron ?? interactive);
</script>

{#snippet inner()}
	{#if lead}<span class="lr-icon lr-lead">{@render lead()}</span>
	{:else if icon}<span class="lr-icon" aria-hidden="true"><Icon name={icon} size={24} /></span>{/if}
	<span class="lr-text">
		<span class="lr-title" class:lr-wrap={wrap}>{title}</span>
		{#if sub}<span class="lr-sub" data-testid={subTestid}>{sub}</span>{/if}
	</span>
	{#if trailing}
		<span class="lr-trail">{@render trailing()}</span>
	{:else}
		{#if value}<span class="lr-value">{value}</span>{/if}
		{#if showChevron}<span class="lr-chev" aria-hidden="true">
				<Icon name="forward" size={20} />
			</span>{/if}
	{/if}
{/snippet}

{#if href}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass an already resolved href -->
	<a class="lr" {href} data-testid={testid} aria-label={label}>{@render inner()}</a>
{:else if onclick}
	<button type="button" class="lr" {onclick} data-testid={testid} aria-label={label}>
		{@render inner()}
	</button>
{:else}
	<div class="lr" data-testid={testid}>{@render inner()}</div>
{/if}

<style>
	.lr {
		display: flex;
		align-items: center;
		gap: var(--lead-gap);
		width: 100%;
		min-height: 56px;
		padding: var(--s-2) 0;
		color: var(--bone);
		text-align: left;
		text-decoration: none;
	}
	/* R2: one thin rule between two rows, owned by the second, inset to the text column */
	:global(.lr) + .lr {
		background: var(--rule-full);
	}
	:global(.lr:has(> .lr-icon)) + .lr:has(> .lr-icon) {
		background: var(--rule-inset);
	}
	.lr-text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.lr-title {
		font: var(--t-item);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.lr-title.lr-wrap {
		white-space: normal;
	}
	.lr-sub {
		font: var(--t-small);
		color: var(--dust);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.lr-value {
		flex: none;
		font: 800 24px/1 var(--f-num);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.lr-icon {
		flex: none;
		width: var(--lead);
		display: grid;
		justify-items: start;
		color: var(--dust);
	}
	/* a short datum (day) sits on the first line of the title */
	.lr-lead {
		align-self: flex-start;
		padding-top: 4px;
	}
	.lr-chev {
		flex: none;
		display: grid;
		color: var(--dust);
	}
	.lr-trail {
		flex: none;
		display: flex;
		align-items: center;
	}
	.lr:focus-visible {
		outline: 3px solid var(--bone);
		outline-offset: 2px;
	}
</style>
