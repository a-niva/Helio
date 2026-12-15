<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Button, Icon, fmt, STR } from '$lib/ui';
	import { buildTonPlan, equipmentSummary, preferredDays } from '$lib/settings';
	import { createEventsStore } from '$lib/settings/store.svelte';
	import { resolve } from '$app/paths';
	import { asRoute } from '$lib/settings/nav';
	import '$lib/settings/l11.css';

	const store = createEventsStore();
	onMount(() => store.attach());

	const equipment = $derived(store.equipment ?? { items: [] });
	const view = $derived.by(() => {
		if (!store.ready || !store.profile) return null;
		return buildTonPlan({
			now: Date.now(),
			events: store.events,
			equipment,
			profile: store.profile,
			days: preferredDays(store.events) ?? [0, 2, 4],
			settings: store.settings
		});
	});

	$effect(() => {
		if (store.ready && !store.profile) void goto(resolve('/onboarding'), { replaceState: true });
	});
</script>

<svelte:head><title>Helio — ton plan</title></svelte:head>

<div class="l11" data-testid="ton-plan">
	{#if view && store.profile}
		<main class="scroll m-slide">
			<div class="t-label lead">C'est prêt</div>
			<h1 class="t-h1" data-testid="plan-title">{STR['L-26'].title}</h1>
			<p class="intro" data-testid="plan-body">
				{fmt(STR['L-26'].body, {
					n: view.week.length,
					min: store.profile.sessionMinutes
				})}
			</p>

			<div class="t-label block">Ta semaine type</div>
			<div data-testid="week">
				{#each view.week as r (r.day)}
					<div class="row" data-testid="plan-day">
						<span class="t-h2 letter">{r.letter}</span>
						<div class="grow">
							<b>{r.title}</b>
							<div class="sub" data-testid="plan-sub">{r.sub}</div>
						</div>
					</div>
				{/each}
			</div>

			<div class="t-label block">Pris en compte</div>
			<div class="check">
				<span class="ok"><Icon name="check" size={20} /></span>
				<span data-testid="taken-equipment">{equipmentSummary(equipment)}</span>
			</div>
			<div class="check">
				<span class="ok"><Icon name="check" size={20} /></span>
				<span>Première séance prudente : Helio apprend tes charges</span>
			</div>
		</main>
		<div class="dock">
			<Button
				variant="primary"
				size="xl"
				testid="start"
				onclick={() => goto(resolve(asRoute('/aujourdhui')))}
			>
				{STR['L-26'].action}
			</Button>
			<Button
				variant="text"
				testid="modify"
				onclick={() => goto(resolve(asRoute('/onboarding?etape=3')))}
			>
				Modifier
			</Button>
		</div>
	{/if}
</div>

<style>
	.lead {
		padding-top: var(--s-6);
	}
	.intro {
		margin-top: var(--s-3);
	}
	h1 {
		margin-top: var(--s-2);
	}
	.block {
		margin-top: var(--s-6);
	}
	.letter {
		width: 48px;
	}
</style>
