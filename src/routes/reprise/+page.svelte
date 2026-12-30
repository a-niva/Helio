<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { markSeen, readSeen, repriseDue, REPRISE } from '$lib/engagement';
	import { getTodayStore } from '$lib/today';
	import { Button, ExerciseRow, Icon, TextAction, Zone, fmt, scrollFade } from '$lib/ui';
	import { coachDelta } from '../seance/seance-view';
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

	function delta(suggestionId: string | null | undefined): string | undefined {
		const s = view?.suggestions.find((x) => x.id === suggestionId);
		return coachDelta(s, store.equipment) ?? undefined;
	}

	/** Length of the short version offered for a gentle restart. */
	const SHORT_MIN = 20;
	const short = $derived(store.availableMin === SHORT_MIN);
	const toggleShort = () => (store.availableMin = short ? null : SHORT_MIN);

	async function go() {
		markShown();
		if (await store.start()) await goto(resolve('/seance'));
	}
	const back = () => {
		markShown();
		store.availableMin = null;
		return goto(resolve('/aujourdhui'), { replaceState: true });
	};
</script>

<svelte:head><title>Helio — reprise</title></svelte:head>

{#if shown && view}
	<div class="l10 shell" data-testid="reprise">
		<main class="scroll" use:scrollFade={{ axis: 'y' }}>
			<div class="t-label top"><Icon name="calendar-check" size={18} />{view.dateLabel}</div>
			<h1 class="t-h1 title" data-testid="reprise-title">{REPRISE.title}</h1>
			<p class="body" data-testid="reprise-body">{REPRISE.body}</p>
			<Zone
				label={fmt(REPRISE.listLabel, { min: view.plan.estimatedMin })}
				icon="list"
				testid="reprise-label"
			>
				<div data-testid="reprise-list">
					{#each view.rows.filter((r) => !r.removed) as r (r.blockId)}
						<ExerciseRow
							name={r.name}
							scheme={r.scheme}
							value={r.value}
							muscle={r.muscle}
							muscleIndex={r.muscleIndex}
							badge={delta(r.suggestionId)}
						/>
					{/each}
				</div>
			</Zone>
		</main>
		<div class="dock">
			<Button size="xl" testid="reprise-go" disabled={store.starting} onclick={go}>
				<Icon name="start" size={22} />{REPRISE.go}
			</Button>
			{#if (store.profile?.sessionMinutes ?? 0) > SHORT_MIN}
				<Button
					variant="ghost"
					testid="reprise-short"
					disabled={store.starting}
					onclick={toggleShort}
				>
					{short ? 'Séance complète' : `Version courte · ${SHORT_MIN}\u00a0min`}
				</Button>
			{/if}
			<TextAction label={REPRISE.back} testid="reprise-back" onclick={back} />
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
		display: flex;
		align-items: center;
		gap: var(--s-2);
		padding-top: var(--s-3);
	}
	.title {
		margin-top: var(--s-2);
		max-width: 7em;
	}
	.body {
		margin-top: var(--s-3);
		font: var(--t-body);
		color: var(--dust);
	}
	/* tighter than between two zones: the list is what this screen is for */
	.scroll > :global(.cz) {
		margin-top: var(--s-4);
	}
	.dock > :global(.ta-root) {
		align-self: center;
		margin: 0;
	}
	.dock {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		padding: var(--s-3) var(--pad);
	}
</style>
