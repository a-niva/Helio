<script lang="ts">
	import { onMount } from 'svelte';
	import { exerciseById, EXAMPLE_EQUIPMENT } from '$lib/catalog';
	import { coachJournal, type JournalEntry } from '$lib/coach-view';
	import { append, currentEquipment, currentSettings, liveEvents } from '$lib/db';
	import { pulseWith } from '$lib/device/haptics';
	import type { HelioEvent } from '$lib/domain';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';
	import { Skeleton } from '$lib/ui';

	let events = $state.raw<HelioEvent[]>([]);
	let ready = $state(false);

	onMount(() => {
		const sub = liveEvents().subscribe({
			next: (e) => {
				events = e;
				ready = true;
			},
			error: () => (ready = true)
		});
		return () => sub.unsubscribe();
	});

	const entries = $derived(
		coachJournal(
			events,
			currentEquipment(events) ?? EXAMPLE_EQUIPMENT,
			(id) => exerciseById(id)?.name ?? 'Exercice retiré'
		)
	);

	const when = new Intl.DateTimeFormat('fr-FR', {
		day: 'numeric',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});

	async function undo(e: JournalEntry) {
		if (!e.undo) return;
		if (e.undo.event.type === 'SuggestionResolved' && e.undo.event.payload.outcome === 'refused')
			pulseWith(currentSettings(events).feedback.haptics, 'refused');
		await append(e.undo.event);
	}
</script>

<svelte:head><title>Helio — journal du coach</title></svelte:head>

<div class="l11" data-testid="journal-coach">
	<TopBar title="Journal du coach" backHref="/aujourdhui" testid="journal-title" />
	<main class="scroll">
		{#if ready && entries.length === 0}
			<Skeleton variant="list" label="Journal vide" />
			<p class="jc-empty" data-testid="journal-empty">
				Les propositions du coach apparaîtront ici.
			</p>
		{:else}
			<ul class="jc-list" data-testid="journal-list">
				{#each entries as e (e.key)}
					<li class="jc-row" data-testid="journal-entry" data-status={e.status}>
						<div class="jc-main">
							<div class="jc-when">{when.format(e.at)}</div>
							<div class="jc-title">{e.title}</div>
							<div class="jc-status" data-testid="journal-status">{e.label}</div>
							{#if e.detail}<div class="jc-detail">{e.detail}</div>{/if}
						</div>
						{#if e.undo}
							<button
								type="button"
								class="jc-undo"
								data-testid="journal-undo"
								onclick={() => void undo(e)}
							>
								{e.undo.label}
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</main>
</div>

<style>
	.jc-list {
		list-style: none;
		margin: var(--s-3) 0 0;
		padding: 0;
	}
	.jc-row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-height: 56px;
		padding: var(--s-3) 0;
		border-bottom: 1px solid var(--line);
	}
	.jc-main {
		flex: 1;
		min-width: 0;
	}
	.jc-when {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.jc-title {
		font: var(--t-body);
		font-weight: 700;
	}
	.jc-status {
		font: var(--t-small);
		color: var(--coach);
	}
	.jc-detail {
		font: var(--t-data);
		color: var(--dust);
	}
	.jc-undo {
		flex: none;
		min-height: 48px;
		padding: 0 var(--s-4);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		font: var(--t-small);
		font-weight: 700;
		color: var(--bone);
	}
	.jc-empty {
		font: var(--t-body);
		color: var(--dust);
		margin-top: var(--s-4);
	}
</style>
