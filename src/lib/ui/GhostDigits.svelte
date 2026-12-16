<!--
	GhostDigits — big numbers over their unlit "8" segments (vision v4 §1, §5.2, §5.3).
	The ghost is the same string with every digit turned into "8" (other characters kept, so
	"1:24" sits on "8:88"), drawn in --ghost. Big Shoulders has no tabular figures ("1" is half an
	"8"), so both layers are built from per-character cells, and each cell holds the ghost glyph
	and the live glyph (one of them invisible): cell n is exactly as wide in both layers and the
	two glyphs are centred on the same axis, at any size, cqi-capped ones included. The two layers
	share ONE grid cell and inherit font, size and line-height from the parent: size it there.
	The ghost layer is aria-hidden and has no text node (glyphs come from attributes through
	pseudo-elements), so textContent and the accessible name only carry the live text.
	Props:
	- text: string        the live text, e.g. "8", "1:24", "120"
	- cells?: number      minimum ghost length; missing leading cells are unlit 8s ("8" on "88").
	                      Both layers are right-aligned, so the live digits land on the last cells.
	- live?: string       extra class(es) on the live layer (e.g. an animation; it scales as one)
	- children?: Snippet  extra content inside the live layer (position: relative), e.g. a ripple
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
		live = '',
		children,
		class: klass = ''
	}: { text: string; cells?: number; live?: string; children?: Snippet; class?: string } = $props();

	const chars = $derived([...text]);
	const ghost = $derived([...ghostText(text, cells)]);
	/** Live glyph above each ghost cell ('' for the leading padding cells). */
	const over = $derived(ghost.map((_, i) => chars[i - (ghost.length - chars.length)] ?? ''));
</script>

<span class="gd {klass}" data-ghost={ghost.join('')} data-testid="ghost-digits">
	<!-- no whitespace between the layers: textContent must be the live text only -->
	<span class="gd-layer gd-ghost" aria-hidden="true">
		{#each ghost as g, i (i)}<span class="gd-c" data-g={g} data-l={over[i]}></span>{/each}
	</span><span class="gd-layer gd-live {live}">
		{#each chars as c, i (i)}<span class="gd-c" data-g={ghost[i + ghost.length - chars.length]}>
				<span>{c}</span>
			</span>{/each}{@render children?.()}
	</span>
</span>

<style>
	.gd {
		display: inline-grid;
		justify-items: end;
		align-items: start;
		white-space: nowrap;
	}
	.gd-layer {
		grid-area: 1 / 1;
		display: inline-flex;
	}
	.gd-ghost {
		color: var(--ghost);
		pointer-events: none;
		user-select: none;
	}
	.gd-live {
		position: relative;
	}
	/* One cell per character: the ghost glyph and the live glyph stacked and centred. */
	.gd-c {
		display: inline-grid;
		justify-items: center;
	}
	.gd-c::before,
	.gd-c::after,
	.gd-c > :global(*) {
		grid-area: 1 / 1;
	}
	.gd-ghost .gd-c::before {
		content: attr(data-g);
		content: attr(data-g) / '';
	}
	.gd-ghost .gd-c::after {
		content: attr(data-l);
		content: attr(data-l) / '';
		visibility: hidden;
	}
	.gd-live .gd-c::before {
		content: attr(data-g);
		content: attr(data-g) / '';
		visibility: hidden;
	}
</style>
