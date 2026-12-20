<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Button, Icon, Zone, ListRow, TextAction, fmt, STR, scrollFade } from '$lib/ui';
	import { WEEK_SHORT, buildTonPlan, equipmentSummary, preferredDays } from '$lib/settings';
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

<div class="l11 l11-fit" data-testid="ton-plan">
	{#if view && store.profile}
		<main class="scroll m-slide" use:scrollFade={{ axis: 'y' }}>
			<span class="np-hero"><Icon name="calendar-check" size={36} /></span>
			<h1 class="t-h1 np-title" data-testid="plan-title">{STR['L-26'].title}</h1>
			<p class="np-intro" data-testid="plan-body">
				{fmt(STR['L-26'].body, {
					n: view.week.length,
					min: store.profile.sessionMinutes
				})}
			</p>

			<Zone label="Ta semaine type" icon="week" testid="week">
				{#each view.week as r (r.day)}
					<ListRow
						title={r.title}
						sub={r.sub}
						label={`${WEEK_SHORT[r.day]} · ${r.title}`}
						testid="plan-day"
						subTestid="plan-sub"
					>
						{#snippet lead()}<span class="lead-day">
								{WEEK_SHORT[r.day].replace('.', '')}
							</span>{/snippet}
					</ListRow>
				{/each}
			</Zone>

			<Zone label="Pris en compte" icon="done">
				<ListRow
					icon="equipment"
					title={equipmentSummary(equipment)}
					wrap
					testid="taken-equipment"
				/>
				<ListRow icon="idea" title="Première séance prudente : Helio apprend tes charges" wrap />
			</Zone>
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
			<TextAction
				label="Modifier"
				testid="modify"
				onclick={() => goto(resolve(asRoute('/onboarding?etape=3')))}
			/>
		</div>
	{/if}
</div>

<style>
	.np-hero {
		display: grid;
		padding-top: var(--s-5);
		color: var(--current);
	}
	.np-title {
		padding-top: var(--s-3);
	}
	.np-intro {
		margin: var(--s-3) 0 var(--gap-out);
		line-height: 1.5;
		font: var(--t-body);
		color: var(--dust);
	}
</style>
