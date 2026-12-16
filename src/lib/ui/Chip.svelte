<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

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
	let fillKey = $state(0);
	let origin = $state({ x: '50%', y: '50%' });

	function press(e: PointerEvent) {
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		origin = { x: `${e.clientX - r.left}px`, y: `${e.clientY - r.top}px` };
		fillKey += 1;
	}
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
	style:--x={origin.x}
	style:--y={origin.y}
	onpointerdown={press}
	{onclick}
>
	{#if selected}
		{#key fillKey}<span class="fill m-fill" aria-hidden="true"></span>{/key}
	{/if}
	<span class="in">
		{@render children()}
		{#if selected}<span class="tick"><Icon name="check" size={16} /></span>{/if}
	</span>
</button>

<style>
	.chip {
		position: relative;
		flex: 1;
		min-width: var(--hit-min);
		height: var(--hit-session);
		display: grid;
		place-items: center;
		border: 2px solid var(--line);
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
	.tick {
		display: inline-flex;
	}
	.proposed {
		border-color: var(--coach);
		color: var(--coach);
	}
	.selected {
		border-color: var(--selected);
	}
	.fill {
		position: absolute;
		inset: 0;
		background: color-mix(in srgb, var(--selected) 14%, transparent);
	}
	.chip:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
