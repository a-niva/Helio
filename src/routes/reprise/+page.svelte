<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { markSeen, readSeen, repriseDue, REPRISE } from '$lib/engagement';
	import { getTodayStore } from '$lib/today';
	import { Button, ExerciseRow, fmt } from '$lib/ui';
	import '$lib/today/l10.css';

	const store = getTodayStore();
	onMount(() => store.attach());

	/** Set once, when the screen is first shown for this return: it is never shown twice. */
	let shown = $state(false);
	let shownFor: number | null = null;

	/** The screen counts as seen only once the user picks one of its two buttons. */
	function markShown() {
		if (shownFor !== null) markSeen(shownFor);
	}

	$effect(() => {
		if (!store.ready || shown) return;
		if (store.onboarding) {
			void goto(resolve('/onboarding'), { replaceState: true });
			return;
		}
		const { due, lastAt } = repriseDue(store.events, store.now, readSeen());
		if (due && lastAt !== null) {
			shownFor = lastAt;
			shown = true;
		} else void goto(resolve('/aujourdhui'), { replaceState: true });
	});

	const view = $derived(store.view);

	async function go() {
		markShown();
		if (await store.start()) await goto(resolve('/seance'));
	}
	const back = () => {
		markShown();
		return goto(resolve('/aujourdhui'), { replaceState: true });
	};
</script>

<svelte:head><title>Helio — reprise</title></svelte:head>

{#if shown && view}
	<div class="l10 shell" data-testid="reprise">
		<main class="scroll">
			<div class="t-label top">{view.dateLabel}</div>
			<h1 class="t-h1 title" data-testid="reprise-title">{REPRISE.title}</h1>
			<p class="body" data-testid="reprise-body">{REPRISE.body}</p>
			<div class="t-label list-label" data-testid="reprise-label">
				{fmt(REPRISE.listLabel, { min: view.plan.estimatedMin })}
			</div>
			<div class="list" data-testid="reprise-list">
				{#each view.rows.filter((r) => !r.removed) as r (r.blockId)}
					<ExerciseRow
						name={r.name}
						scheme={r.scheme}
						value={r.value}
						muscle={r.muscle}
						muscleIndex={r.muscleIndex}
						coach={r.coach}
					/>
				{/each}
			</div>
		</main>
		<div class="dock">
			<Button size="xl" testid="reprise-go" disabled={store.starting} onclick={go}>
				{REPRISE.go}
			</Button>
			<Button variant="text" testid="reprise-back" onclick={back}>{REPRISE.back}</Button>
		</div>
	</div>
{/if}

<style>
	.shell {
		height: 100dvh;
		display: flex;
		flex-direction: column;
		background: var(--floor);
	}
	.scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 0 var(--pad) var(--s-3);
	}
	.top {
		padding-top: var(--s-4);
	}
	.title {
		margin-top: var(--s-5);
		font-size: 64px;
		max-width: 5.5em;
	}
	.body {
		margin-top: var(--s-4);
		font: var(--t-body);
	}
	.list-label {
		margin-top: var(--s-6);
	}
	.list {
		margin-top: var(--s-2);
	}
	.dock {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		padding: var(--s-3) var(--pad);
	}
</style>
