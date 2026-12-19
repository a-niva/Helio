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
	import { WEEK_SHORT, preferredDays, sessionNames } from '$lib/settings';
	import { Icon, ListRow, Zone } from '$lib/ui';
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
			<Zone label="Cycle en cours">
				<h2 class="t-h2 cyc" data-testid="cycle-title">
					<Icon name={cycle.deload ? 'rest' : 'repeat'} size={26} />
					<span>
						{#if cycle.deload}
							Semaine d’allègement
						{:else}
							Semaine {cycle.week} sur {cycle.total}, puis allègement
						{/if}
					</span>
				</h2>
				<div class="cycle" data-testid="cycle" aria-hidden="true">
					{#each cycle.cells as c, i (i)}<i class={c} data-cell={c}></i>{/each}
				</div>
				<div class="t-small dust cycle-legend">
					<span>S1</span><span>allègement</span>
				</div>

				{#if proposal && kept !== proposalKey}
					<div class="note" data-testid="frequency-proposal">
						<b class="coachtxt">
							<Icon name="coach" size={18} /> Tu t’entraînes plutôt {proposal.to}&nbsp;fois par
							semaine.
						</b>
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
			</Zone>

			<Zone label="Semaine type" icon="week" testid="week">
				{#each week as r (r.day)}
					<ListRow
						icon="calendar-check"
						title={`${WEEK_SHORT[r.day]} · ${r.name}`}
						sub={`${view.plan.blocks.length}\u00a0exercices · ~${view.plan.estimatedMin}\u00a0min`}
						testid="plan-day"
					/>
				{/each}
			</Zone>

			<Zone label="Objectif de la semaine" icon="goal">
				<ListRow icon="target" title="Séances par semaine">
					{#snippet trailing()}
						<span class="goal" data-testid="weekly-goal">{profile.sessionsPerWeek}</span>
					{/snippet}
				</ListRow>
			</Zone>

			<Zone>
				<ListRow
					icon="library"
					title="Bibliothèque d’exercices"
					href={resolve(asRoute('/bibliotheque'))}
					testid="to-library"
				/>
			</Zone>
		{/if}
	</main>
</div>

<style>
	/* S15: same top margin and size as the root title of the other tab screens */
	.plan .top {
		min-height: 0;
		align-items: flex-start;
		padding-top: var(--s-4);
		padding-bottom: var(--s-2);
	}
	.big {
		flex: 1;
	}
	.cyc {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		margin-top: var(--s-2);
	}
	.plan :global(.cz) {
		margin-top: var(--gap-out);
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
		margin-top: var(--s-6);
		line-height: 1.5;
		border-left: 3px solid var(--bone);
		padding-left: var(--s-3);
		font: var(--t-small);
	}
	.coachtxt {
		color: var(--bone);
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
	.goal {
		font: var(--t-h2);
	}
</style>
