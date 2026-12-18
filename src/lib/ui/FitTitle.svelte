<!--
  FitTitle (R8): an uppercase condensed title that keeps to `lines` lines.
  Props: text, max = 40, min = 32 (px), lines = 2, testid?, level? (heading level, default none = <p>).
  Behaviour: starts at `max` and steps down by 4 px until the text fits in `lines` lines (never below
  `min`); at `min` it is clamped with an ellipsis on the last line. Line-height is 1 (room for accents).
  Measured on mount, when the text or props change, and when the width changes (ResizeObserver).
  The rendered size is exposed as data-size, the clamp as data-clamped.
-->
<script lang="ts">
	import { pickFitSize } from './fit-title';

	let {
		text,
		max = 40,
		min = 32,
		lines = 2,
		testid,
		level
	}: {
		text: string;
		max?: number;
		min?: number;
		lines?: number;
		testid?: string;
		level?: 1 | 2 | 3;
	} = $props();

	let el = $state<HTMLElement>();
	let size = $state<number | null>(null);
	let clamped = $state(false);

	function measure() {
		if (!el) return;
		const node = el;
		const prevSize = node.style.fontSize;
		const prevClamp = node.style.getPropertyValue('-webkit-line-clamp');
		node.style.setProperty('-webkit-line-clamp', 'unset');
		const res = pickFitSize(max, min, lines, (s) => {
			node.style.fontSize = `${s}px`;
			return Math.round(node.scrollHeight / s);
		});
		node.style.setProperty('-webkit-line-clamp', prevClamp);
		node.style.fontSize = prevSize;
		size = res.size;
		clamped = !res.fits;
	}

	$effect(() => {
		void text;
		void max;
		void min;
		void lines;
		measure();
	});

	$effect(() => {
		if (!el || typeof ResizeObserver === 'undefined') return;
		let w = el.clientWidth;
		const ro = new ResizeObserver(() => {
			if (el && el.clientWidth !== w) {
				w = el.clientWidth;
				measure();
			}
		});
		ro.observe(el);
		return () => ro.disconnect();
	});

	const fs = $derived(size ?? max);
</script>

<svelte:element
	this={level ? `h${level}` : 'p'}
	bind:this={el}
	class="ft-root"
	class:ft-clamp={clamped}
	data-testid={testid}
	data-size={fs}
	data-clamped={clamped}
	style:font-size="{fs}px"
	style:--ft-lines={lines}
>
	{text}
</svelte:element>

<style>
	.ft-root {
		margin: 0;
		font: 800 1em/1 var(--f-num);
		text-transform: uppercase;
		overflow-wrap: anywhere;
		min-width: 0;
	}
	.ft-clamp {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: var(--ft-lines);
		line-clamp: var(--ft-lines);
		overflow: hidden;
	}
</style>
