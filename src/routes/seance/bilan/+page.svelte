<script lang="ts">
	import { page } from '$app/state';
	import { goReplace } from '$lib/nav/back';
	import type { SessionFeeling } from '$lib/domain';
	import { Button, Chip, RecordStamp } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';
	import { findRecords, getSessionController, showVolume, summarize } from '$lib/session';

	const ctrl = getSessionController();

	let picked = $state<SessionFeeling | null>(null);

	const session = $derived(ctrl.session);
	const summary = $derived(
		session ? summarize(session.sets, session.startedAt, ctrl.lastSet?.at ?? ctrl.nowMs) : null
	);
	const records = $derived(session ? findRecords(ctrl.events, session, ctrl.equipment) : []);
	const volume = $derived(session && showVolume(session.sets) ? summary?.volumeKg : null);
	const date = $derived(
		new Date(ctrl.nowMs).toLocaleDateString('fr-FR', {
			weekday: 'long',
			day: 'numeric',
			month: 'short'
		})
	);
	const incomplete = $derived(!!session?.position);

	const FEELINGS: { id: SessionFeeling; text: string; testid: string }[] = [
		{ id: 'easy', text: STR['L-22'].easy, testid: 'feel-easy' },
		{ id: 'ok', text: STR['L-22'].ok, testid: 'feel-ok' },
		{ id: 'hard', text: STR['L-22'].hard, testid: 'feel-hard' }
	];

	let summaryAsked = false;

	$effect(() => {
		const phase = ctrl.phase;
		if (!ctrl.ready || ctrl.finishPending) return;
		// "Terminer la séance" from Aujourd'hui: ask for the summary of the interrupted session.
		if (!summaryAsked && page.url.searchParams.has('finir') && ctrl.session) {
			summaryAsked = true;
			ctrl.finishFromAway();
			return;
		}
		if (phase === 'summary') return;
		void goReplace(ctrl.justFinished ? '/aujourdhui' : '/seance');
	});

	function finish(f: SessionFeeling | null) {
		picked = f;
		void ctrl.finishWithFeeling(f);
	}

	$effect(() => {
		if (!ctrl.finishPending) picked = null;
	});
</script>

{#if session && summary}
	<div class="scroll" data-testid="bilan">
		<div class="label top">Séance terminée · {date}</div>
		<h1 class="title name">{session.plan.name}</h1>

		<div class="kpi" class:two={records.length === 0} data-testid="kpi">
			<div>
				<div class="num">{summary.durationMin}</div>
				<div class="label">min</div>
			</div>
			<div>
				<div class="num">{summary.sets}</div>
				<div class="label">séries</div>
			</div>
			{#if records.length > 0}
				<div>
					<div class="num pr">{records.length}</div>
					<div class="label">{records.length > 1 ? 'records' : 'record'}</div>
				</div>
			{/if}
		</div>
		{#if volume}
			<p class="data dust vol" data-testid="volume">
				Volume : {volume.toLocaleString('fr-FR')}&nbsp;kg
			</p>
		{/if}

		{#each records as r, i (r.exerciseId)}
			<div class="rec" style:--i={i} data-testid="record">
				<RecordStamp />
				<div>
					<b>{r.name} : {r.text}</b>
					<div class="data dust">{r.before}</div>
				</div>
			</div>
		{/each}

		{#if incomplete}
			<button type="button" class="back" onclick={() => ctrl.leaveSummary()}>
				Reprendre la séance
			</button>
		{/if}
	</div>
	<div class="dock">
		<div class="label">{STR['L-22'].question}</div>
		<div class="chips" role="radiogroup" aria-label={STR['L-22'].question}>
			{#each FEELINGS as f (f.id)}
				<Chip
					text
					selected={picked === f.id}
					testid={f.testid}
					label={f.text}
					onclick={() => !ctrl.finishPending && finish(f.id)}
				>
					{f.text}
				</Chip>
			{/each}
		</div>
		<Button
			variant="text"
			testid="finish-no-feel"
			onclick={() => !ctrl.finishPending && finish(null)}
		>
			{STR['L-22'].skip}
		</Button>
	</div>
{/if}

<style>
	.top {
		padding-top: var(--s-4);
	}
	.name {
		margin-top: var(--s-2);
	}
	.kpi {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		margin-top: var(--s-4);
	}
	.kpi.two {
		grid-template-columns: repeat(2, 1fr);
	}
	.kpi > div {
		padding: var(--s-3) 0;
	}
	.kpi > div + div {
		border-left: 1px solid var(--line);
		padding-left: var(--s-3);
	}
	.num {
		font: var(--t-h1);
		font-variant-numeric: tabular-nums;
	}
	.num.pr {
		color: var(--pr);
	}
	.vol {
		margin-top: var(--s-3);
	}
	.rec {
		display: flex;
		align-items: center;
		gap: var(--s-4);
		margin-top: var(--s-5);
	}
	.rec :global(.stamp) {
		animation-delay: calc(var(--i) * 120ms);
	}
	.chips {
		display: flex;
		gap: var(--s-2);
	}
	.back {
		margin-top: var(--s-5);
		min-height: var(--hit-min);
		color: var(--coach);
		font: var(--t-data);
		text-decoration: underline;
	}
	.back:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
