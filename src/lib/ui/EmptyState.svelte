<!--
  Empty screen: icon, title, one sentence, one secondary action. Left aligned, at the top of the
  content. href (pass a resolve()d path) renders a link with the look of Button ghost; onaction a
  Button. testid goes on the block, actionTestid on the action.
-->
<script lang="ts">
	import Button from './Button.svelte';
	import Icon, { type IconName } from './Icon.svelte';

	let {
		icon,
		title,
		text,
		actionLabel,
		href,
		onaction,
		testid,
		actionTestid
	}: {
		icon: IconName;
		title: string;
		text?: string;
		actionLabel?: string;
		href?: string;
		onaction?: () => void;
		testid?: string;
		actionTestid?: string;
	} = $props();
</script>

<div class="es" data-testid={testid}>
	<span class="es-icon"><Icon name={icon} size={40} /></span>
	<h2 class="es-title">{title}</h2>
	{#if text}<p class="es-text">{text}</p>{/if}
	{#if actionLabel}
		<div class="es-action">
			{#if href}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass an already resolved href -->
				<a class="es-link" {href} data-testid={actionTestid}>{actionLabel}</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<Button variant="ghost" testid={actionTestid} onclick={onaction}>{actionLabel}</Button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.es {
		display: grid;
		justify-items: start;
		gap: var(--s-3);
		padding-top: var(--es-top, var(--s-6));
	}
	.es-icon {
		display: grid;
		color: var(--dust);
	}
	.es-title {
		margin: 0;
		font: var(--t-h2);
		text-transform: uppercase;
	}
	.es-text {
		margin: 0;
		font: var(--t-body);
		color: var(--dust);
	}
	.es-action {
		justify-self: stretch;
		margin-top: var(--s-3);
	}
	/* same look as Button ghost, for an action that navigates */
	.es-link {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: var(--hit-session);
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		font: 800 20px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-align: center;
		text-decoration: none;
		color: inherit;
	}
	.es-link:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
