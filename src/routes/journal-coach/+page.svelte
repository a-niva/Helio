<script lang="ts">
	import { fmtDateShort } from '$lib/ui/format';
	import { onMount } from 'svelte';
	import { exerciseById, EXAMPLE_EQUIPMENT } from '$lib/catalog';
	import { coachJournal, type JournalEntry } from '$lib/coach-view';
	import { append, currentEquipment, currentSettings, liveEvents } from '$lib/db';
	import { pulseWith } from '$lib/device/haptics';
	import type { HelioEvent } from '$lib/domain';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';
	import { Icon, ListRow, Skeleton, TextAction, Zone } from '$lib/ui';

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

	/** Entries are newest first: one group per calendar day, in the same order. */
	const days = $derived.by(() => {
		const out: { key: string; label: string; entries: JournalEntry[] }[] = [];
		for (const e of entries) {
			const key = new Date(e.at).toDateString();
			const last = out.at(-1);
			if (last && last.key === key) last.entries.push(e);
			else out.push({ key, label: fmtDateShort(e.at), entries: [e] });
		}
		return out;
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
				<Icon name="coach" size={32} />
				<span>Les propositions du coach apparaîtront ici.</span>
			</p>
		{:else}
			{#if ready}
				<p class="t-small dust jc-intro">Ses propositions et tes réponses.</p>
			{/if}
			<div data-testid="journal-list">
				{#each days as day (day.key)}
					<Zone label={day.label} icon="calendar-check">
						{#each day.entries as e (e.key)}
							<div class="jc-entry" data-testid="journal-entry" data-status={e.status}>
								<ListRow title={e.title} sub={e.sub} wrap>
									{#snippet trailing()}
										{#if e.undo}
											<TextAction
												label={e.undo.label}
												align="end"
												testid="journal-undo"
												onclick={() => void undo(e)}
											/>
										{/if}
									{/snippet}
								</ListRow>
							</div>
						{/each}
					</Zone>
				{/each}
			</div>
		{/if}
	</main>
</div>

<style>
	/* the entries are wrapped for their test id: the rule between two rows is drawn here */
	.jc-entry + .jc-entry > :global(.lr) {
		background: var(--rule-full);
	}
	.jc-intro {
		margin-bottom: var(--s-4);
	}
	.jc-empty {
		font: var(--t-body);
		color: var(--dust);
		margin-top: var(--s-5);
		display: grid;
		justify-items: start;
		gap: var(--s-3);
	}
</style>
