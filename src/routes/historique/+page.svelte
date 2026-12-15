<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { appendMany } from '$lib/db';
	import type { NewEvent } from '$lib/domain';
	import { Button, Icon, Sheet, Skeleton, Stepper, Toast } from '$lib/ui';
	import { getTodayStore } from '$lib/today';
	import {
		buildHistory,
		formatDay,
		formatMonth,
		plural,
		type HistoryExercise,
		type HistorySession
	} from '$lib/progress';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const NBSP = '\u00a0';
	const store = getTodayStore();
	onMount(() => store.attach());

	/** Sessions removed on screen, written to the journal when the 5 s undo window closes. */
	let removed = $state<HistorySession | null>(null);
	let hidden = $state<string[]>([]);

	const all = $derived(buildHistory(store.events, store.equipment));
	const sessions = $derived(all.filter((s) => !hidden.includes(s.sessionId)));
	const groups = $derived.by(() => {
		const out: { month: string; items: HistorySession[] }[] = [];
		for (const s of sessions) {
			const month = formatMonth(s.startedAt, store.now);
			const g = out.at(-1);
			if (g && g.month === month) g.items.push(s);
			else out.push({ month, items: [s] });
		}
		return out;
	});

	let openId = $state<string | null>(null);
	const detail = $derived(sessions.find((s) => s.sessionId === openId) ?? null);

	// Correction sheet: one exercise of the open session, values kept as a draft until « Enregistrer ».
	let editing = $state<HistoryExercise | null>(null);
	let sheetOpen = $state(false);
	let draft = $state<Record<string, number>>({});

	function edit(ex: HistoryExercise) {
		editing = ex;
		draft = {};
		sheetOpen = true;
	}

	const value = (s: HistoryExercise['sets'][number]) =>
		s.result.mode === 'isometric' ? (s.result.holdS ?? 0) : (s.result.reps ?? 0);

	async function saveCorrections() {
		if (!editing) return;
		const events: NewEvent[] = [];
		for (const s of editing.sets) {
			const v = draft[s.eventId];
			if (v === undefined || v === value(s)) continue;
			events.push({
				type: 'SetCorrected',
				payload: {
					setEventId: s.eventId,
					patch: s.result.mode === 'isometric' ? { holdS: v } : { reps: v },
					channel: 'tap'
				}
			});
		}
		if (events.length) await appendMany(events);
		sheetOpen = false;
	}

	async function commitRemoval(s: HistorySession) {
		// No « delete » event exists: every set of the session is undone, the journal stays append-only.
		const events: NewEvent[] = s.exercises.flatMap((ex) =>
			ex.sets.map((x) => ({
				type: 'SetUndone' as const,
				payload: { setEventId: x.eventId, channel: 'tap' as const }
			}))
		);
		await appendMany(events);
		hidden = hidden.filter((id) => id !== s.sessionId);
	}

	function remove(s: HistorySession) {
		if (removed) void commitRemoval(removed);
		removed = s;
		hidden = [...hidden, s.sessionId];
		openId = null;
	}

	function undoRemoval() {
		if (removed) hidden = hidden.filter((id) => id !== removed!.sessionId);
		removed = null;
	}

	function expire() {
		if (removed) void commitRemoval(removed);
		removed = null;
	}

	onDestroy(() => {
		if (removed) void commitRemoval(removed);
	});
</script>

<svelte:head><title>Helio — historique</title></svelte:head>

<div class="l11" data-testid="historique">
	<TopBar title="Historique" backHref="/progres" testid="title" />
	<div class="scroll">
		{#if store.ready && sessions.length === 0}
			<div class="empty" data-testid="history-empty">
				<Skeleton variant="list" rows={3} label="Aucune séance pour le moment" />
				<p class="body">Tes séances apparaîtront ici.</p>
			</div>
		{:else}
			{#each groups as g (g.month)}
				<div class="group-label month">{g.month}</div>
				{#each g.items as s (s.sessionId)}
					<button
						type="button"
						class="row sess"
						aria-expanded={openId === s.sessionId}
						data-testid="session-row"
						onclick={() => (openId = openId === s.sessionId ? null : s.sessionId)}
					>
						<span class="grow">
							<b>{s.name}</b>
							<span class="sub t-data">
								{formatDay(s.startedAt)} · {s.minutes}{NBSP}min · {s.setCount}{NBSP}{plural(
									s.setCount,
									'série',
									'séries'
								)}
							</span>
						</span>
						{#if s.records > 0}
							<span class="rec t-label" data-testid="session-records">
								◆ {s.records}{NBSP}{plural(s.records, 'record', 'records')}
							</span>
						{/if}
						<Icon name={openId === s.sessionId ? 'down' : 'forward'} />
					</button>
					{#if detail && detail.sessionId === s.sessionId}
						<div class="detail" data-testid="session-detail">
							{#each detail.exercises as ex (ex.exerciseId)}
								<div class="row">
									<span class="grow">
										<b>{ex.name}</b>
										<span class="sub t-data">
											{ex.summary}
											{#if ex.record}<span class="rec" data-testid="exercise-record">
													◆ record
												</span>{/if}
										</span>
									</span>
									<Button variant="text" testid="correct" onclick={() => edit(ex)}>Corriger</Button>
								</div>
							{/each}
							<Button variant="text" testid="delete-session" onclick={() => remove(s)}>
								Supprimer cette séance
							</Button>
						</div>
					{/if}
				{/each}
			{/each}
		{/if}
	</div>
</div>

<Sheet bind:open={sheetOpen} label="Corriger les séries" title={editing?.name}>
	{#if editing}
		<div class="sets">
			{#each editing.sets as s, i (s.eventId)}
				<div class="label">
					Série {i + 1}
					{#if s.corrected}· corrigée{/if}
				</div>
				<Stepper
					label={s.result.mode === 'isometric' ? `Durée, série ${i + 1}` : `Reps, série ${i + 1}`}
					unit={s.result.mode === 'isometric' ? 's' : undefined}
					bind:value={() => draft[s.eventId] ?? value(s), (v) => (draft[s.eventId] = v)}
					min={0}
					max={s.result.mode === 'isometric' ? 600 : 99}
				/>
			{/each}
			<Button variant="primary" testid="save-corrections" onclick={() => void saveCorrections()}>
				Enregistrer
			</Button>
		</div>
	{/if}
</Sheet>

{#if removed}
	<Toast message="Séance supprimée" onundo={undoRemoval} onexpire={expire} />
{/if}

<style>
	.month {
		margin-top: var(--s-4);
		padding-bottom: var(--s-1);
	}
	.sess {
		width: 100%;
		text-align: left;
	}
	.grow {
		display: grid;
		gap: var(--s-1);
	}
	.rec {
		color: var(--pr-text);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
	}
	.detail {
		display: grid;
		padding-left: var(--s-3);
		border-left: 2px solid var(--line);
		margin-bottom: var(--s-3);
	}
	.empty {
		margin-top: var(--s-6);
		display: grid;
		gap: var(--s-5);
	}
	.body {
		font: var(--t-body);
	}
	.sets {
		display: grid;
		gap: var(--s-3);
		padding-bottom: var(--s-4);
	}
	.label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust-on-slab);
	}
</style>
