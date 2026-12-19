<!-- List row with a leading pictogram (same look as ListRow). href or onclick; chevron on links. -->
<script lang="ts">
	import { Icon, type IconName } from '$lib/ui';

	let {
		icon,
		title,
		sub,
		href,
		onclick,
		testid
	}: {
		icon: IconName;
		title: string;
		sub?: string;
		href?: string;
		onclick?: () => void;
		testid?: string;
	} = $props();
</script>

{#snippet inner()}
	<span class="ir-ico"><Icon name={icon} size={22} /></span>
	<span class="ir-text">
		<span class="ir-title">{title}</span>
		{#if sub}<span class="ir-sub">{sub}</span>{/if}
	</span>
	{#if href}<span class="ir-chev" aria-hidden="true"><Icon name="forward" size={20} /></span>{/if}
{/snippet}

{#if href}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass an already resolved href -->
	<a class="ir" {href} data-testid={testid}>{@render inner()}</a>
{:else}
	<button type="button" class="ir" {onclick} data-testid={testid}>{@render inner()}</button>
{/if}

<style>
	.ir {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: 64px;
		padding: var(--s-3) 0;
		border-bottom: 1px solid var(--line);
		color: var(--bone);
		text-align: left;
		text-decoration: none;
	}
	.ir-ico {
		flex: none;
		display: grid;
		color: var(--dust);
	}
	.ir-text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.ir-title {
		font: var(--t-body);
		font-weight: 600;
	}
	.ir-sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.ir-chev {
		flex: none;
		display: grid;
		color: var(--dust);
	}
	.ir:focus-visible {
		outline: 3px solid var(--bone);
		outline-offset: 2px;
	}
</style>
