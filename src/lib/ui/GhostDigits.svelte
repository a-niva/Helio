<!--
	GhostDigits — big numbers over their unlit "8" segments (vision v4 §1, §5.2, §5.3).
	The ghost is the same string with every digit turned into "8" (other characters kept, so
	"1:24" sits on "8:88"), drawn in --ghost. Ghost and live text are two items of ONE grid
	cell and inherit the same font, size, line-height and tabular figures from the parent, so they
	align exactly at any size, cqi-capped ones included. Size it from the parent (font / font-size).
	The ghost is a ::before with empty alt text: never in textContent nor in the accessibility tree.
	Props:
	- text: string        the live text, e.g. "8", "1:24", "120"
	- cells?: number      minimum ghost length; missing leading cells are unlit 8s ("8" on "88").
	                      The live text is right-aligned so its digits land on the last cells.
	- children?: Snippet  replaces the default live <span> (to key or animate it); every child is
	                      placed in the same cell, right-aligned
	- class?: string      extra class on the root
-->
<script lang="ts" module>
	/** "1:24" -> "8:88"; with cells = 2, "8" -> "88". */
	export function ghostText(text: string, cells = 0): string {
		return text.replace(/\d/g, '8').padStart(cells, '8');
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		text,
		cells = 0,
		children,
		class: klass = ''
	}: { text: string; cells?: number; children?: Snippet; class?: string } = $props();
</script>

<span class="gd {klass}" data-ghost={ghostText(text, cells)} data-testid="ghost-digits">
	{#if children}{@render children()}{:else}<span class="gd-live">{text}</span>{/if}
</span>

<style>
	.gd {
		display: inline-grid;
		justify-items: end;
		align-items: start;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.gd::before {
		content: attr(data-ghost);
		content: attr(data-ghost) / '';
		grid-area: 1 / 1;
		color: var(--ghost);
		pointer-events: none;
		user-select: none;
	}
	.gd > :global(*) {
		grid-area: 1 / 1;
	}
</style>
