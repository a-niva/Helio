<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { append, effectiveSets } from '$lib/db';
	import { createEnv } from '$lib/coach';
	import { MUSCLE_LABEL } from '$lib/coach/zones';
	import { exerciseById } from '$lib/catalog';
	import { MUSCLES } from '$lib/domain';
	import { Skeleton } from '$lib/ui';
	import { coachContext, getTodayStore } from '$lib/today';
	import {
		RUNG_LABEL,
		bestSet,
		buildHistory,
		equipmentText,
		formatDay,
		modeText,
		summarizeSets
	} from '$lib/progress';
	import { formatResult } from '$lib/session/format';
	import SwitchRow from '$lib/settings/SwitchRow.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const NBSP = '\u00a0';
	const store = getTodayStore();
	onMount(() => store.attach());

	const id = $derived(page.url.searchParams.get('id') ?? '');
	const ex = $derived(exerciseById(id));
	const muscles = $derived(
		ex
			? [
					...ex.primary.map((m) => ({ m, main: true })),
					...ex.secondary.map((m) => ({ m, main: false }))
				]
			: []
	);

	const sets = $derived(effectiveSets(store.events).filter((s) => s.exerciseId === id));
	const best = $derived(bestSet(sets, store.equipment));
	const sessionCount = $derived(new Set(sets.map((s) => s.sessionId)).size);
	const recent = $derived(
		buildHistory(store.events, store.equipment)
			.flatMap((s) =>
				s.exercises.filter((e) => e.exerciseId === id).map((e) => ({ at: s.startedAt, e }))
			)
			.slice(0, 5)
	);
	const coach = $derived.by(() => {
		if (!ex) return null;
		const env = createEnv(
			coachContext({
				now: store.events.at(-1)?.at ?? 0,
				events: store.events,
				equipment: store.equipment,
				settings: store.settings
			})
		);
		return { rung: env.j.exSessions(id).at(-1)?.rung ?? null, locked: env.locked(id) };
	});

	async function setLocked(locked: boolean) {
		await append({ type: 'CoachOverride', payload: { exerciseId: id, locked } });
	}
</script>

<svelte:head><title>Helio — {ex?.name ?? 'exercice'}</title></svelte:head>

<div class="l11" data-testid="exercice">
	<TopBar title={ex?.name ?? 'Exercice'} backHref="/bibliotheque" testid="title" />
	<div class="scroll stack" style:--gap="var(--s-5)">
		{#if !ex}
			<div class="stack">
				<Skeleton variant="list" rows={2} label="Exercice introuvable" />
				<p class="body">Cet exercice n’est pas dans la bibliothèque.</p>
			</div>
		{:else}
			<section>
				<ul class="muscles" data-testid="muscles">
					{#each muscles as { m, main } (m)}
						<li class="muscle">
							<i
								class="dot"
								style:background={`var(--m-${MUSCLES.indexOf(m) + 1})`}
								aria-hidden="true"
							></i>
							{MUSCLE_LABEL[m]}{main ? '' : ' (secondaire)'}
						</li>
					{/each}
				</ul>
				<p class="t-small dust" data-testid="mode">{modeText(ex)} · {equipmentText(ex)}</p>
			</section>

			<section class="facts" data-testid="facts">
				<div>
					<div class="t-label">Meilleure série</div>
					<div class="val" data-testid="best-set">
						{best ? formatResult(best.result, store.equipment) : '—'}
					</div>
				</div>
				<div>
					<div class="t-label">Séances</div>
					<div class="val" data-testid="session-count">{sessionCount}</div>
				</div>
				<div>
					<div class="t-label">Progression par</div>
					<div class="val" data-testid="rung">
						{coach?.rung ? RUNG_LABEL[coach.rung].toLowerCase() : '—'}
					</div>
				</div>
			</section>

			<section>
				<div class="t-label">Consigne</div>
				<p class="body" data-testid="cue">{ex.cue}</p>
			</section>

			<section>
				<div class="t-label">Dernières séances</div>
				{#if recent.length === 0}
					<div class="empty">
						<Skeleton variant="list" rows={2} label="Aucune séance pour cet exercice" />
						<p class="body">Tes séances de cet exercice apparaîtront ici.</p>
					</div>
				{:else}
					{#each recent as r (r.at)}
						<div class="row" data-testid="recent-row">
							<span class="grow">
								<b>{formatDay(r.at)}</b>
								<span class="sub t-data">{summarizeSets(r.e.sets, store.equipment)}</span>
							</span>
							{#if r.e.record}<span class="rec t-label">◆ record</span>{/if}
						</div>
					{/each}
				{/if}
			</section>

			<section>
				<div class="t-label">Réglages du coach</div>
				<SwitchRow
					label="Ne plus ajuster cet exercice"
					sub={`Helio garde tes valeurs${NBSP}: ni hausse ni baisse proposée.`}
					checked={coach?.locked ?? false}
					testid="lock"
					onchange={(v) => void setLocked(v)}
				/>
			</section>
		{/if}
	</div>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--s-5);
		padding-top: var(--s-3);
	}
	.muscles {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2) var(--s-4);
		list-style: none;
		padding: 0;
		margin: 0 0 var(--s-2);
	}
	.muscle {
		font: var(--t-body);
		font-weight: 600;
	}
	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-right: var(--s-1);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--s-3);
	}
	.val {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}
	.body {
		font: var(--t-body);
	}
	.grow {
		display: grid;
		gap: var(--s-1);
	}
	.rec {
		color: var(--pr-text);
	}
	.empty {
		display: grid;
		gap: var(--s-4);
	}
</style>
