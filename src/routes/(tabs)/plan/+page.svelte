<script lang="ts">
	import { onMount } from 'svelte';
	import { pulseWith } from '$lib/device/haptics';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { appendMany } from '$lib/db';
	import { createEnv } from '$lib/coach';
	import {
		coachContext,
		WEEK_LETTERS,
		acceptFrequencyEvents,
		cycleView,
		frequencyProposal,
		getTodayStore
	} from '$lib/today';
	import { preferredDays, sessionNames } from '$lib/settings';
	import { asRoute } from '$lib/settings/nav';
	import '$lib/settings/l11.css';

	const store = getTodayStore();
	onMount(() => store.attach());

	const KEPT_KEY = 'helio.plan.frequency-kept';
	let kept = $state<string | null>(null);
	onMount(() => {
		try {
			kept = localStorage.getItem(KEPT_KEY);
		} catch {
			kept = null;
		}
	});

	const view = $derived(store.view);
	const profile = $derived(store.profile);
	const cycle = $derived.by(() => {
		if (!store.ready || !profile) return null;
		const env = createEnv(
			coachContext({
				now: store.now,
				events: store.events,
				equipment: store.equipment,
				settings: store.settings
			})
		);
		return cycleView(env.deload());
	});
	const proposal = $derived(
		profile && store.ready
			? frequencyProposal(store.events, store.now, profile.sessionsPerWeek)
			: null
	);
	const proposalKey = $derived(proposal ? `${proposal.from}>${proposal.to}` : null);
	const week = $derived.by(() => {
		if (!view) return [];
		const days = preferredDays(store.events) ?? [0, 2, 4];
		const names = sessionNames(view.plan.name, days.length);
		return days.map((d, i) => ({ day: d, letter: WEEK_LETTERS[d], name: names[i] }));
	});

	$effect(() => {
		if (store.ready && !store.profile)
			void goto(resolve(asRoute('/onboarding')), { replaceState: true });
	});

	async function accept() {
		if (!profile || !proposal) return;
		await appendMany(acceptFrequencyEvents(profile, proposal.to));
	}

	function keep() {
		pulseWith(store.settings.feedback.haptics, 'refused');
		kept = proposalKey;
		try {
			if (proposalKey) localStorage.setItem(KEPT_KEY, proposalKey);
		} catch {
			// per-viewer convenience only
		}
	}
</script>

<svelte:head><title>Helio — plan</title></svelte:head>

<div class="l11 plan" data-testid="plan">
	<header class="top"><h1 class="t-h1 big">Plan</h1></header>
	<main class="scroll">
		{#if cycle && profile && view}
			<div class="t-label">Cycle en cours</div>
			<h2 class="t-h2 cyc" data-testid="cycle-title">
				{#if cycle.deload}
					Semaine d’allègement
				{:else}
					Semaine {cycle.week} sur {cycle.total}, puis allègement
				{/if}
			</h2>
			<div class="cycle" data-testid="cycle" aria-hidden="true">
				{#each cycle.cells as c, i (i)}<i class={c} data-cell={c}></i>{/each}
			</div>
			<div class="t-small dust cycle-legend">
				<span>S1</span><span>allègement</span>
			</div>

			{#if proposal && kept !== proposalKey}
				<div class="note" data-testid="frequency-proposal">
					<b class="coachtxt">Tu t’entraînes plutôt {proposal.to}&nbsp;fois par semaine.</b>
					On passe à {proposal.to}&nbsp;séances&nbsp;?
					<div class="btns">
						<button type="button" class="yes" data-testid="frequency-accept" onclick={accept}>
							Oui, passer à {proposal.to}
						</button>
						<button type="button" class="no" data-testid="frequency-keep" onclick={keep}>
							Garder {proposal.from}
						</button>
					</div>
				</div>
			{/if}

			<div class="t-label group">Semaine type</div>
			<div data-testid="week">
				{#each week as r (r.day)}
					<div class="row" data-testid="plan-day">
						<span class="t-h2 letter">{r.letter}</span>
						<div class="grow">
							<b>{r.name}</b>
							<div class="sub">
								{view.plan.blocks.length}&nbsp;exercices · ~{view.plan.estimatedMin}&nbsp;min
							</div>
						</div>
					</div>
				{/each}
			</div>

			<div class="t-label group">Objectif de la semaine</div>
			<div class="row">
				<div class="grow">Séances par semaine</div>
				<span class="t-h2" data-testid="weekly-goal">{profile.sessionsPerWeek}</span>
			</div>
			<a class="lib" href={resolve(asRoute('/bibliotheque'))} data-testid="to-library">
				Bibliothèque d’exercices
			</a>
		{/if}
	</main>
</div>

<style>
	.big {
		font-size: 40px;
		flex: 1;
	}
	.cyc {
		margin-top: var(--s-2);
	}
	.cycle {
		display: flex;
		gap: var(--s-1);
		margin-top: var(--s-3);
	}
	.cycle i {
		flex: 1;
		height: 12px;
		background: var(--line);
	}
	.cycle i.done {
		background: var(--bone);
	}
	.cycle i.now {
		background: var(--current);
		outline: 2px solid var(--current);
		outline-offset: 2px;
	}
	.cycle i.light {
		background: repeating-linear-gradient(45deg, var(--dust) 0 2px, transparent 2px 5px);
	}
	.cycle-legend {
		display: flex;
		justify-content: space-between;
		margin-top: var(--s-2);
	}
	.note {
		margin-top: var(--s-5);
		border-left: 3px solid var(--coach);
		padding-left: var(--s-3);
		font: var(--t-small);
	}
	.coachtxt {
		color: var(--coach);
	}
	.btns {
		display: flex;
		gap: var(--s-2);
		margin-top: var(--s-3);
	}
	.btns button {
		flex: 1;
		min-height: 48px;
		border-radius: var(--r-2);
		font: 600 16px var(--f-txt);
	}
	.yes {
		border: 2px solid var(--line);
	}
	.no {
		color: var(--dust);
	}
	.group {
		margin-top: var(--s-5);
	}
	.letter {
		width: 48px;
	}
	.lib {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: var(--hit-session);
		margin-top: var(--s-4);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		font: 600 17px var(--f-txt);
	}
</style>
