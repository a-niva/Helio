<script lang="ts">
	import { onMount } from 'svelte';
	import { appendMany } from '$lib/db';
	import type { Profile } from '$lib/domain';
	import type { WeekDay } from '$lib/domain/ext-l11';
	import { goReplace } from '$lib/nav/back';
	import {
		DURATIONS,
		EXPERIENCE_CHOICES,
		GOAL_CHOICES,
		MAX_TRAINING_DAYS,
		MIN_TRAINING_DAYS,
		WEEK_LETTERS,
		WEEK_NAMES,
		toggleTrainingDay,
		trainingConsequence,
		trainingEvents,
		trainingOf,
		type Training
	} from '$lib/settings';
	import { createEventsStore } from '$lib/settings/store.svelte';
	import Segmented from '$lib/settings/Segmented.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import { Chip, Zone } from '$lib/ui';
	import '$lib/settings/l11.css';

	const store = createEventsStore();
	// Local copy: quick taps chain on the last choice, not on a store that has not caught up yet.
	let local = $state.raw<{ profile: Profile; training: Training } | null>(null);
	const current = $derived(
		local ??
			(store.profile
				? { profile: store.profile, training: trainingOf(store.profile, store.events) }
				: null)
	);

	onMount(() => store.attach());

	$effect(() => {
		if (store.ready && !store.profile) void goReplace('/onboarding');
	});

	function change(patch: Partial<Training>) {
		if (!current) return;
		const before = current.training;
		const training = { ...before, ...patch };
		const events = trainingEvents(current.profile, before, training);
		if (events.length === 0) return;
		const written = events.find((e) => e.type === 'ProfileSet');
		local = { profile: written?.payload.profile ?? current.profile, training };
		void appendMany(events);
	}

	const experienceOptions = EXPERIENCE_CHOICES.map((c) => ({ value: c.value, label: c.title }));
</script>

<svelte:head><title>Helio — mon entraînement</title></svelte:head>

<div class="l11" data-testid="entrainement">
	<TopBar title="Mon entraînement" backHref="/reglages" />
	{#if current}
		{@const t = current.training}
		<main class="scroll">
			<Zone label="Jours habituels" icon="week">
				<div class="days" role="group" aria-label="Jours habituels">
					{#each WEEK_LETTERS as letter, i (i)}
						<button
							type="button"
							class="day press-c"
							role="checkbox"
							aria-checked={t.days.includes(i as WeekDay)}
							aria-label={WEEK_NAMES[i]}
							data-testid={`day-${i}`}
							onclick={() => change({ days: toggleTrainingDay(t.days, i as WeekDay) })}
						>
							{letter}
						</button>
					{/each}
				</div>
				<p class="consequence" role="status" data-testid="consequence">
					{trainingConsequence(t.days.length)}
				</p>
				{#if t.days.length === MIN_TRAINING_DAYS}
					<p class="t-small dust">Au moins un jour reste coché.</p>
				{:else if t.days.length === MAX_TRAINING_DAYS}
					<p class="t-small dust">Un jour de repos reste libre.</p>
				{/if}
			</Zone>

			<Zone label="Durée d’une séance" icon="clock">
				<div class="chips" role="radiogroup" aria-label="Durée d’une séance">
					{#each DURATIONS as m (m)}
						<Chip
							text
							selected={t.minutes === m}
							testid={`min-${m}`}
							onclick={() => change({ minutes: m })}
						>
							{m}&nbsp;min
						</Chip>
					{/each}
				</div>
			</Zone>

			<Zone label="Objectif" icon="goal">
				<div class="goals" role="radiogroup" aria-label="Objectif">
					{#each GOAL_CHOICES as c (c.value)}
						<div class="goal">
							<Chip
								text
								selected={t.goal === c.value}
								testid={`goal-${c.value}`}
								onclick={() => change({ goal: c.value })}
							>
								<span class="two">
									<span>{c.title}</span>
									<span class="hint">{c.sub}</span>
								</span>
							</Chip>
						</div>
					{/each}
				</div>
			</Zone>

			<Zone label="Expérience" icon="medal">
				<Segmented
					label="Tu t’entraînes depuis"
					testid="exp"
					value={t.experience}
					options={experienceOptions}
					onchange={(v) => change({ experience: v as Training['experience'] })}
				/>
			</Zone>
			<p class="t-small dust saved">Chaque changement est enregistré tout de suite.</p>
		</main>
	{/if}
</div>

<style>
	/* Slightly wider than the column so that seven targets reach 44 px at 360 px. */
	.days {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: var(--s-1);
		margin: 0 calc(-1 * var(--s-1));
	}
	.day {
		min-width: 0;
		height: var(--hit-session);
		display: grid;
		place-items: center;
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		font: 600 15px var(--f-txt);
	}
	.day[aria-checked='true'] {
		background: var(--current);
		border-color: var(--current);
		color: var(--on-current);
	}
	.saved {
		margin-top: var(--s-4);
	}
	.consequence {
		margin-top: var(--s-3);
		font: var(--t-body);
	}
	.chips {
		display: flex;
		gap: var(--s-2);
	}
	.goals {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.goal {
		display: flex;
	}
	.two {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.hint {
		font: var(--t-small);
	}
	.goal :global(.chip.neutral .hint) {
		color: var(--dust);
	}
</style>
