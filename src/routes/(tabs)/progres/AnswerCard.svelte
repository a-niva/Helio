<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { Icon } from '$lib/ui';
	import { asRoute } from '$lib/settings/nav';

	let {
		id,
		href,
		question,
		figure,
		unit = '',
		answer,
		chart
	}: {
		id: string;
		href: string;
		/** Short question, as a zone label. */
		question: string;
		/** The answer in one figure ("+6 kg", "7/8", "60 %"). */
		figure: string;
		/** Small word after the figure ("sem."). */
		unit?: string;
		/** One sentence. */
		answer: string;
		/** Mini-chart at scale, 56 px high. */
		chart: Snippet;
	} = $props();
</script>

<a class="ac" href={resolve(asRoute(href))} data-testid={`q-${id}`}>
	<span class="ac-head">
		<span class="ac-q">{question}</span>
		<Icon name="forward" />
	</span>
	<span class="ac-figure" data-testid={`q-${id}-figure`}>
		{figure}{#if unit}<small>&nbsp;{unit}</small>{/if}
	</span>
	<span class="ac-answer" data-testid={`q-${id}-answer`}>{answer}</span>
	<span class="ac-chart">{@render chart()}</span>
</a>

<style>
	.ac {
		display: grid;
		gap: var(--s-1);
		padding: var(--s-4) 0 var(--s-5);
		border-bottom: 1px solid var(--line);
		text-decoration: none;
		color: var(--bone);
		-webkit-tap-highlight-color: transparent;
	}
	.ac:active {
		background: var(--press);
	}
	.ac:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.ac-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		color: var(--dust);
	}
	.ac-q {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
	}
	.ac-figure {
		font: 800 40px/1 var(--f-num);
		font-variant-numeric: proportional-nums;
		text-transform: uppercase;
	}
	.ac-figure small {
		font: var(--t-small);
		text-transform: none;
		color: var(--dust);
	}
	.ac-answer {
		font: var(--t-small);
		color: var(--dust);
	}
	.ac-chart {
		display: block;
		margin-top: var(--s-3);
		min-height: 56px;
	}
</style>
