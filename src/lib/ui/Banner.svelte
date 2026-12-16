<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import { exitDrop } from './motion';

	let {
		variant = 'info',
		actionLabel,
		onaction,
		testid,
		children
	}: {
		variant?: 'info' | 'warning';
		/** Optional action, e.g. "Annuler". Never modal. */
		actionLabel?: string;
		onaction?: () => void;
		testid?: string;
		children: Snippet;
	} = $props();
</script>

<div
	class="banner {variant} m-rise"
	role={variant === 'warning' ? 'alert' : 'status'}
	data-testid={testid}
	data-exit-group="banner"
	out:exitDrop
>
	<span class="ico"><Icon name={variant === 'warning' ? 'alert' : 'info'} /></span>
	<div class="txt">{@render children()}</div>
	{#if actionLabel}
		<button type="button" class="act" onclick={() => onaction?.()}>{actionLabel}</button>
	{/if}
</div>

<style>
	.banner {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-height: 48px;
		padding: var(--s-2) var(--s-4);
		background: var(--slab-2);
		border-left: 4px solid var(--coach);
		font: var(--t-small);
	}
	.warning {
		border-left-color: var(--caution);
	}
	.ico {
		display: inline-flex;
		color: var(--coach);
	}
	.warning .ico {
		color: var(--caution);
	}
	.txt {
		flex: 1;
		min-width: 0;
	}
	.act {
		flex: none;
		min-width: var(--hit-min);
		height: var(--hit-min);
		padding: 0 var(--s-2);
		font: 800 16px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.act:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
