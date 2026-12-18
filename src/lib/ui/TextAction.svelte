<!--
  TextAction (R6): the quiet secondary action. Archivo 600, --bone, no outline, no underline.
  A <button>, or an <a href> when href is given.
  Props: label (visible text), onclick?, href? (pass a resolve()d path), testid?,
    tone? 'neutral' | 'danger' (danger = --pr-text), align? 'start' | 'end' (default start).
  Hit height: --hit (44 px; 56 px inside .seance, see tokens.css). Pressed overlay from press.css.
-->
<script lang="ts">
	let {
		label,
		onclick,
		href,
		testid,
		tone = 'neutral',
		align = 'start',
		ariaLabel
	}: {
		label: string;
		onclick?: (e: MouseEvent) => void;
		href?: string;
		testid?: string;
		tone?: 'neutral' | 'danger';
		align?: 'start' | 'end';
		/** Accessible name when it must say more than the visible label (« Passer Pompes »). */
		ariaLabel?: string;
	} = $props();
</script>

{#if href}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass an already resolved href -->
	<a
		class="ta-root ta-{tone} ta-{align}"
		{href}
		data-testid={testid}
		aria-label={ariaLabel}
		{onclick}
	>
		{label}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button
		type="button"
		class="ta-root ta-{tone} ta-{align}"
		data-testid={testid}
		aria-label={ariaLabel}
		{onclick}
	>
		{label}
	</button>
{/if}

<style>
	.ta-root {
		display: inline-flex;
		align-items: center;
		min-height: var(--hit, var(--hit-min));
		min-width: var(--hit-min);
		padding: 0 var(--s-2);
		border: 0;
		background: none;
		font: 600 15px/1.2 var(--f-txt);
		color: var(--bone);
		text-decoration: none;
		cursor: pointer;
	}
	.ta-danger {
		color: var(--pr-text);
	}
	.ta-start {
		justify-content: flex-start;
		margin-left: calc(var(--s-2) * -1);
	}
	.ta-end {
		justify-content: flex-end;
		margin-left: auto;
		margin-right: calc(var(--s-2) * -1);
	}
	.ta-root:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
