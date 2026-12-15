<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { SessionFeeling } from '$lib/domain';
	import { Button } from '$lib/ui';
	import { getSessionController, summarize } from '$lib/session';

	const ctrl = getSessionController();

	let feeling = $state<SessionFeeling | null>(null);
	let leaving = false;

	const session = $derived(ctrl.session);
	const summary = $derived(
		session ? summarize(session.sets, session.startedAt, ctrl.lastSet?.at ?? ctrl.nowMs) : null
	);
	const date = $derived(
		new Date(ctrl.nowMs).toLocaleDateString('fr-FR', {
			weekday: 'long',
			day: 'numeric',
			month: 'short'
		})
	);
	const incomplete = $derived(!!session?.position);

	const FEELINGS: { id: SessionFeeling; text: string }[] = [
		{ id: 'easy', text: 'Facile' },
		{ id: 'ok', text: 'Correct' },
		{ id: 'hard', text: 'Dur' }
	];

	$effect(() => {
		if (!ctrl.ready || leaving) return;
		if (ctrl.phase !== 'summary') void goto(resolve('/seance'), { replaceState: true });
	});

	async function done() {
		leaving = true;
		await ctrl.finish(feeling);
		await goto(resolve('/'));
	}

	function back() {
		ctrl.leaveSummary();
	}
</script>

{#if session && summary}
	<div class="scroll">
		<div class="label top">Séance terminée · {date}</div>
		<h1 class="title name">{session.plan.name}</h1>

		<div class="kpi">
			<div>
				<div class="num">{summary.durationMin}</div>
				<div class="label">min</div>
			</div>
			<div>
				<div class="num">{summary.sets}</div>
				<div class="label">séries</div>
			</div>
			<div>
				<div class="num">{summary.bodyweightReps}</div>
				<div class="label">reps PDC</div>
			</div>
			<div>
				<div class="num">{summary.volumeKg.toLocaleString('fr-FR')}</div>
				<div class="label">kg</div>
			</div>
		</div>

		<div class="label sect">Ressenti global</div>
		<div class="chips" role="radiogroup" aria-label="Ressenti global">
			{#each FEELINGS as f (f.id)}
				<button
					type="button"
					class="chip"
					class:on={feeling === f.id}
					role="radio"
					aria-checked={feeling === f.id}
					onclick={() => (feeling = feeling === f.id ? null : f.id)}
				>
					{f.text}
				</button>
			{/each}
		</div>

		{#if incomplete}
			<button type="button" class="back" onclick={back}>Reprendre la séance</button>
		{/if}
	</div>
	<div class="dock">
		<Button onclick={() => void done()}>Terminer</Button>
	</div>
{/if}

<style>
	.top {
		padding-top: 10px;
	}
	.name {
		font-size: 54px;
		margin-top: 8px;
	}
	.kpi {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		margin-top: 16px;
	}
	.kpi > div {
		padding: 12px 0 10px;
	}
	.kpi > div + div {
		border-left: 1px solid var(--line);
		padding-left: 10px;
	}
	.num {
		font: 800 34px/0.9 var(--f-display);
		font-variant-numeric: tabular-nums;
	}
	.kpi .label {
		margin-top: 4px;
	}
	.sect {
		margin-top: 22px;
	}
	.chips {
		display: flex;
		gap: 8px;
		margin-top: 8px;
	}
	.chip {
		flex: 1;
		height: 56px;
		border: 2px solid var(--line);
		border-radius: var(--r);
		font: 800 22px var(--f-display);
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.chip.on {
		background: var(--plate);
		border-color: var(--plate);
		color: var(--floor);
	}
	.chip:focus-visible,
	.back:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.back {
		margin-top: 22px;
		min-height: 48px;
		color: var(--coach);
		font: 500 13px var(--f-mono);
		text-decoration: underline;
	}
</style>
