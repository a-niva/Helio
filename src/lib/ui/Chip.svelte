<!--
  Chip: a choice. Selected = --bone fill with --floor text (R5, same as Segmented); neutral keeps
  the 2 px --outline edge; proposed (by Helio) = --coach outline, ignored once selected.
  Props: selected, proposed, text (Archivo instead of numerals), role, label, testid, onclick, children.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		selected = false,
		proposed = false,
		text = false,
		role = 'radio',
		label,
		testid,
		onclick,
		children
	}: {
		selected?: boolean;
		/** Proposed by Helio: --coach outline. Ignored once selected. */
		proposed?: boolean;
		/** Text style (Archivo) instead of big numerals. */
		text?: boolean;
		role?: 'radio' | 'checkbox' | 'button';
		label?: string;
		testid?: string;
		onclick?: (e: MouseEvent) => void;
		children: Snippet;
	} = $props();

	const chipState = $derived(selected ? 'selected' : proposed ? 'proposed' : 'neutral');
</script>

<button
	type="button"
	class="chip press-c {chipState}"
	class:text
	data-state={chipState}
	data-testid={testid}
	{role}
	aria-checked={role === 'button' ? undefined : selected}
	aria-pressed={role === 'button' ? selected : undefined}
	aria-label={label}
	{onclick}
>
	<span class="in">{@render children()}</span>
</button>

<style>
	.chip {
		position: relative;
		flex: 1;
		min-width: var(--hit-min);
		height: var(--hit-session);
		display: grid;
		place-items: center;
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		font: 800 22px var(--f-num);
		overflow: hidden;
	}
	.chip.text {
		font: 600 15px var(--f-txt);
		padding: 0 var(--s-3);
	}
	.in {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: var(--s-1);
	}
	.proposed {
		border-color: var(--coach);
		color: var(--coach);
	}
	/* R5: the one way to show a choice. Fill --bone, text --floor; no tick, no thick outline. */
	.selected {
		background: var(--selected);
		border-color: var(--selected);
		color: var(--floor);
	}
	.chip:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
