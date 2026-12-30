<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { appendMany } from '$lib/db';
	import { feasibleExercises, familyOf, familyPrefs } from '$lib/catalog';
	import { Button, Chip, Icon, TextAction, scrollFade } from '$lib/ui';
	import type { IconName } from '$lib/ui';
	import { goReplace } from '$lib/nav/back';
	import {
		DURATIONS,
		EXPERIENCE_CHOICES,
		GOAL_CHOICES,
		STEP_COUNT,
		WEEK_LETTERS,
		WEEK_NAMES,
		answersFrom,
		defaultAnswers,
		draftToEquipment,
		emptyDraft,
		equipmentToDraft,
		feasibleCount,
		nextStep,
		onboardingEvents,
		preferredDays,
		toggleDay,
		type Step
	} from '$lib/settings';
	import { createEventsStore } from '$lib/settings/store.svelte';
	import { resolve } from '$app/paths';
	import EquipmentEditor from '$lib/settings/EquipmentEditor.svelte';
	import FamilyPicker from '$lib/settings/FamilyPicker.svelte';
	import RestoreBackup from '$lib/settings/RestoreBackup.svelte';
	import { prefersReducedMotion } from '$lib/ui/motion';
	import RollingCount from '$lib/settings/RollingCount.svelte';
	import '$lib/settings/l11.css';
	import type { WeekDay } from '$lib/domain/ext-l11';

	const store = createEventsStore();
	let step = $state<Step>(1);
	let answers = $state(defaultAnswers());
	let saving = $state(false);
	let prefilled = false;
	let checkedProfile = false;

	const count = $derived(feasibleCount(draftToEquipment(answers.equipment)));
	const visibleFamilies = $derived([
		...new Set(
			feasibleExercises(draftToEquipment(answers.equipment)).flatMap((x) => familyOf(x) ?? [])
		)
	]);

	const GOAL_ICON: Record<string, IconName> = {
		strength: 'trophy',
		hypertrophy: 'muscle',
		fitness: 'energy'
	};
	const EXPERIENCE_ICON: Record<string, IconName> = {
		beginner: 'start',
		intermediate: 'trend-up',
		advanced: 'medal'
	};

	onMount(() => {
		const stop = store.attach();
		const asked = Number(page.url.searchParams.get('etape'));
		if (asked >= 1 && asked <= STEP_COUNT) step = asked as Step;
		return stop;
	});

	// A profile already exists and no step is asked: the onboarding is done.
	$effect(() => {
		if (!store.ready || checkedProfile) return;
		checkedProfile = true;
		if (store.profile && !page.url.searchParams.has('etape') && !saving) {
			void goReplace('/aujourdhui');
		}
	});

	// Coming back from "Ton plan" (Modifier): start from what was chosen.
	$effect(() => {
		if (!store.ready || prefilled) return;
		prefilled = true;
		if (!store.profile) return;
		answers = answersFrom(
			store.profile,
			store.equipment,
			preferredDays(store.events),
			equipmentToDraft(store.equipment) ?? emptyDraft(),
			familyPrefs(store.events)
		);
	});

	function advance() {
		clearTimeout(pending);
		chosen = null;
		const next = nextStep(step);
		if (next) step = next;
		else void finish();
	}

	function previous() {
		if (step > 1) {
			clearTimeout(pending);
			chosen = null;
			step = (step - 1) as Step;
		}
	}

	// A tapped card shows its chosen state for 150 ms, then the flow advances (immediately under reduced motion).
	const CHOSEN_MS = 150;
	let chosen = $state<string | null>(null);
	let pending: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(pending));

	function choose(key: string, apply: () => void) {
		if (chosen) return;
		apply();
		if (prefersReducedMotion()) {
			advance();
			return;
		}
		chosen = key;
		pending = setTimeout(() => {
			chosen = null;
			advance();
		}, CHOSEN_MS);
	}

	async function finish() {
		if (saving) return;
		saving = true;
		await appendMany(onboardingEvents($state.snapshot(answers)));
		await goto(resolve('/onboarding/plan'));
	}

	function pickGoal(v: (typeof GOAL_CHOICES)[number]['value']) {
		choose(`goal-${v}`, () => (answers.goal = v));
	}
	function pickExperience(v: (typeof EXPERIENCE_CHOICES)[number]['value']) {
		choose(`exp-${v}`, () => (answers.experience = v));
	}
	function noEquipment() {
		answers.equipment = emptyDraft();
		advance();
	}
</script>

<svelte:head><title>Helio — bienvenue</title></svelte:head>

<div class="l11 l11-fit" data-testid="onboarding" data-step={step}>
	<header class="top">
		{#if step > 1}
			<button
				type="button"
				class="back"
				aria-label="Retour"
				data-testid="onboarding-back"
				onclick={previous}
			>
				<Icon name="back" />
			</button>
		{/if}
		<span class="t-label lbl" data-testid="step-label">
			Étape {step} sur {STEP_COUNT}{step === 3 ? ' · matériel' : step === 4 ? ' · goûts' : ''}
		</span>
		<button type="button" class="skip" data-testid="skip" onclick={advance}>Passer</button>
	</header>
	<div class="prog" aria-hidden="true">
		{#each [1, 2, 3, 4, 5] as i (i)}<i class:on={i <= step}></i>{/each}
	</div>

	{#key step}
		<main
			class="scroll stack m-slide"
			class:fill={step === 1 || step === 2}
			use:scrollFade={{ axis: 'y' }}
		>
			{#if step === 1}
				<h1 class="t-h1">Tu veux surtout…</h1>
				<div class="cards">
					{#each GOAL_CHOICES as c (c.value)}
						<button
							type="button"
							class="big"
							class:chosen={chosen === `goal-${c.value}`}
							data-testid={`goal-${c.value}`}
							onclick={() => pickGoal(c.value)}
						>
							<span class="ico"><Icon name={GOAL_ICON[c.value]} size={32} /></span>
							<span class="txt">
								<span class="t-h2">{c.title}</span>
								<span class="sub">{c.sub}</span>
							</span>
						</button>
					{/each}
				</div>
				{#if store.ready && !store.profile}
					<RestoreBackup onrestored={() => void goReplace('/aujourdhui')} />
				{/if}
			{:else if step === 2}
				<h1 class="t-h1">Tu t’entraînes depuis…</h1>
				<div class="cards">
					{#each EXPERIENCE_CHOICES as c (c.value)}
						<button
							type="button"
							class="big"
							class:chosen={chosen === `exp-${c.value}`}
							data-testid={`exp-${c.value}`}
							onclick={() => pickExperience(c.value)}
						>
							<span class="ico"><Icon name={EXPERIENCE_ICON[c.value]} size={32} /></span>
							<span class="txt">
								<span class="t-h2">{c.title}</span>
								{#if c.sub}<span class="sub">{c.sub}</span>{/if}
							</span>
						</button>
					{/each}
				</div>
			{:else if step === 3}
				<h1 class="t-h1">Qu’as-tu chez toi&nbsp;?</h1>
				<p class="dust">Helio ne te proposera que ce que tu peux faire.</p>
				<EquipmentEditor bind:draft={answers.equipment} variant="cards" />
			{:else if step === 4}
				<h1 class="t-h1">Qu’aimes-tu faire&nbsp;?</h1>
				<p class="dust">Touche pour aimer, retouche pour éviter. Rien n’est obligatoire.</p>
				<FamilyPicker
					likes={answers.likes}
					visible={visibleFamilies}
					onchange={(l) => (answers.likes = l)}
				/>
			{:else}
				<h1 class="t-h1">Ton rythme</h1>
				<div class="t-label lab"><Icon name="week" size={18} />Jours habituels</div>
				<div class="days" role="group" aria-label="Jours habituels">
					{#each WEEK_LETTERS as letter, i (i)}
						<button
							type="button"
							class="day"
							role="checkbox"
							aria-checked={answers.days.includes(i as WeekDay)}
							aria-label={WEEK_NAMES[i]}
							data-testid={`day-${i}`}
							onclick={() => (answers.days = toggleDay(answers.days, i as WeekDay))}
						>
							{letter}
						</button>
					{/each}
				</div>
				<div class="t-label lab"><Icon name="clock" size={18} />Durée d’une séance</div>
				<div class="chips" role="radiogroup" aria-label="Durée d’une séance">
					{#each DURATIONS as m (m)}
						<Chip
							text
							selected={answers.minutes === m}
							testid={`min-${m}`}
							onclick={() => (answers.minutes = m)}
						>
							{m}&nbsp;min
						</Chip>
					{/each}
				</div>
				<p class="t-small dust">Helio ajuste ensuite à ce que tu fais vraiment.</p>
			{/if}
		</main>
	{/key}

	{#if step >= 3}
		<div class="dock">
			{#if step === 3}
				<p class="t-small feasible" data-testid="feasible">
					<RollingCount value={count} testid="feasible-count" />
					{count > 1 ? 'exercices faisables' : 'exercice faisable'} avec ce matériel
				</p>
			{/if}
			<Button
				variant="primary"
				testid="continue"
				disabled={saving || (step === 5 && answers.days.length === 0)}
				onclick={advance}
			>
				{step === STEP_COUNT ? 'Terminer' : 'Continuer'}
			</Button>
			{#if step === 3}
				<TextAction
					label="Rien de tout ça : poids du corps"
					testid="no-equipment"
					onclick={noEquipment}
				/>
			{/if}
		</div>
	{/if}
</div>

<style>
	.lbl {
		flex: 1;
	}
	.skip {
		min-width: var(--hit-min);
		height: var(--hit-min);
		padding: 0 var(--s-3);
		font: 600 15px var(--f-txt);
		color: var(--dust);
	}
	.prog {
		display: flex;
		gap: var(--s-1);
		padding: 0 var(--pad);
		margin-bottom: var(--s-5);
	}
	.prog i {
		flex: 1;
		height: 4px;
		background: var(--line);
	}
	.prog i.on {
		background: var(--bone);
	}
	.scroll {
		padding-top: var(--s-5);
		--gap: var(--s-4);
	}
	.scroll.fill {
		display: flex;
		flex-direction: column;
	}
	.cards {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: var(--s-3);
		padding-bottom: var(--s-6);
	}
	.big {
		display: flex;
		align-items: center;
		gap: var(--s-4);
		text-align: left;
		width: 100%;
		min-height: 96px;
		padding: var(--s-4);
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
	}
	.big .ico {
		flex: none;
		display: grid;
		color: var(--dust);
	}
	.big .txt {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.big.chosen .ico {
		color: var(--floor);
	}
	.lab {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		margin-top: var(--s-3);
	}
	.big .sub {
		font: var(--t-small);
		color: var(--dust);
		margin-top: var(--s-1);
	}
	.big.chosen {
		background: var(--bone);
		border-color: var(--bone);
		color: var(--floor);
	}
	.big.chosen .sub {
		color: var(--floor);
	}
	.days {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: var(--s-1);
	}
	.day {
		min-width: 0;
		height: var(--hit-min);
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
	.day:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.chips {
		display: flex;
		gap: var(--s-2);
	}
	.feasible {
		text-align: center;
	}
	.t-small :global(b) {
		font: var(--t-h2);
	}
</style>
