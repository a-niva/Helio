<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button, Icon } from '$lib/ui';
	import { sparkPoints } from '$lib/progress';

	let {
		id,
		title,
		answer,
		spark,
		open = $bindable(false),
		body
	}: {
		id: string;
		title: string;
		/** One sentence, always visible, before any chart. */
		answer: string;
		/** Values of the 64 × 24 mini-curve shown while folded. */
		spark: number[];
		open?: boolean;
		/** Receives true when the table view is asked for. */
		body: Snippet<[boolean]>;
	} = $props();

	let table = $state(false);
</script>

<section class="q" data-testid={`q-${id}`}>
	<button
		type="button"
		class="head"
		aria-expanded={open}
		aria-controls={`panel-${id}`}
		data-testid={`q-${id}-toggle`}
		onclick={() => (open = !open)}
	>
		<span class="txt">
			<span class="t-h2">{title}</span>
			<span class="answer" data-testid={`q-${id}-answer`}>{answer}</span>
		</span>
		{#if !open && spark.length > 0}
			<svg class="spark" viewBox="0 0 64 24" width="64" height="24" aria-hidden="true">
				<polyline points={sparkPoints(spark)} />
			</svg>
		{/if}
		<Icon name={open ? 'down' : 'forward'} />
	</button>
	{#if open}
		<div class="body" id={`panel-${id}`}>
			{@render body(table)}
			<Button variant="text" testid={`q-${id}-table`} onclick={() => (table = !table)}>
				{table ? 'Voir le graphique' : 'Voir en tableau'}
			</Button>
		</div>
	{/if}
</section>

<style>
	.q {
		border-bottom: 1px solid var(--line);
	}
	.head {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: var(--hit-session);
		padding: var(--s-3) 0;
		text-align: left;
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: var(--s-1);
	}
	.answer {
		font: var(--t-small);
		color: var(--dust);
	}
	.spark {
		flex: none;
		fill: none;
		stroke: var(--bone);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.body {
		display: grid;
		gap: var(--s-3);
		padding-bottom: var(--s-4);
	}
	.head:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
