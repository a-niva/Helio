<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { Icon, type IconName } from '$lib/ui';
	import { asRoute } from '$lib/settings/nav';

	let {
		id,
		icon,
		href,
		question,
		figure,
		unit = '',
		answer,
		chart
	}: {
		id: string;
		icon: IconName;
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
		<span class="ac-q"><Icon name={icon} size={24} />{question}</span>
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
		gap: var(--s-2);
		padding: var(--s-5) 0 var(--s-6);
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
		display: inline-flex;
		align-items: center;
		gap: var(--lead-gap);
		font: var(--t-item);
		color: var(--bone);
	}
	/* R2: one thin rule between two answers, owned by the second */
	:global(.ac) + .ac {
		border-top: 1px solid var(--line);
	}
	.ac-figure {
		font: 800 40px/1 var(--f-num);
		font-variant-numeric: proportional-nums;
	}
	.ac-figure small {
		font: var(--t-small);
		color: var(--dust);
	}
	.ac-answer {
		font: var(--t-small);
		color: var(--dust);
	}
	.ac-chart {
		display: block;
		margin-top: var(--s-4);
		min-height: 56px;
	}
</style>
