<script lang="ts">
	import { Button, RirPills, SetList, Sheet, Stepper, type SetRow } from '$lib/ui';
	import { formatPlanned, formatResult, formatTarget, getSessionController } from '$lib/session';
	import { achievableLoads, isAtMax } from '$lib/catalog';
	import LoadingPanel from './LoadingPanel.svelte';
	import LoadStepper from './LoadStepper.svelte';
	import SessionHeader from './SessionHeader.svelte';

	const ctrl = getSessionController();

	let loadingOpen = $state(false);

	const cur = $derived(ctrl.current);
	const block = $derived(ctrl.session?.blocks[cur?.blockIndex ?? 0]);
	const planned = $derived(cur?.planned);
	const equipment = $derived(ctrl.equipment);
	const draft = $derived(ctrl.draft);
	const hasLoad = $derived(
		!!cur?.exercise &&
			draft.load.kind !== 'band' &&
			achievableLoads(equipment, cur.exercise).length > 1
	);
	const atMax = $derived(
		!!cur?.exercise && draft.load.kind !== 'none' && isAtMax(equipment, cur.exercise, draft.load)
	);
	const loadTag = $derived(
		draft.load.kind === 'implement'
			? draft.load.count === 2
				? 'PAR HALTÈRE'
				: '1 HALTÈRE'
			: draft.load.kind === 'barbell'
				? 'TOTAL'
				: ''
	);
	const showRir = $derived.by(() => {
		const ask = ctrl.settings.coach.askRir;
		if (ask === 'never') return false;
		if (ask === 'always') return true;
		return !!planned && planned.mode === 'load_reps' && planned.load.kind !== 'none';
	});
	const repsSource = $derived(
		planned?.source === 'coach' && draft.reps === planned.plannedReps ? 'coach' : 'user'
	);

	const rows = $derived.by<SetRow[]>(() => {
		if (!cur || !block || !planned) return [];
		return cur.block.sets.map((s, i) => {
			const done = block.sets.find((x) => x.setIndex === i);
			if (done)
				return {
					text: formatResult(done.result, equipment),
					note: done.result.rir !== null ? `rés. ${done.result.rir}` : undefined,
					status: 'done' as const
				};
			if (i === cur.setIndex) return { text: '', status: 'active' as const };
			return { text: formatPlanned(s, equipment), status: 'todo' as const };
		});
	});

	const recall = $derived.by(() => {
		const prev = ctrl.previous;
		if (!prev || !cur) return '';
		const s = prev.sets[Math.min(cur.setIndex, prev.sets.length - 1)];
		const day = new Date(prev.endedAt).toLocaleDateString('fr-FR', { weekday: 'long' });
		return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${formatResult(s.result, equipment)}`;
	});
</script>

{#if cur && planned}
	<SessionHeader />
	<div class="scroll">
		<h1 class="title name">{cur.name}</h1>
		<div class="mono dust meta">
			{formatTarget(cur.block.sets)}
		</div>

		<div class="sl"><SetList sets={rows} label={`Séries de ${cur.name}`} /></div>

		{#if hasLoad}
			<div class="lbl-row">
				<span class="label">Charge{loadTag ? ' · ' : ''}<span class="swap">{loadTag}</span></span>
				{#if atMax}<span class="mono dust small">max de ton matériel</span>{/if}
			</div>
			<LoadStepper
				exercise={cur.exercise}
				{equipment}
				load={draft.load}
				onchange={(load) => ctrl.setDraft({ load })}
			></LoadStepper>
		{/if}

		{#if planned.mode !== 'isometric'}
			<div class="label rl">Répétitions</div>
			<div class="val">
				<Stepper
					label="Répétitions"
					bind:value={() => draft.reps ?? 0, (v) => ctrl.setDraft({ reps: v })}
					source={repsSource}
					min={0}
					max={99}
					decLabel="Moins une répétition"
					incLabel="Plus une répétition"
				/>
			</div>
		{/if}

		{#if showRir}
			<div class="label rl">Réserve · facultatif</div>
			<div class="val">
				<RirPills
					value={draft.rir}
					suggested={planned.rirTarget}
					onchange={(rir) => ctrl.setDraft({ rir })}
				/>
			</div>
		{/if}

		{#if recall}
			<div class="mono dust recall">{recall}</div>
		{/if}
	</div>

	<div class="dock">
		<div class="dock-row">
			<Button variant="ghost" onclick={() => (loadingOpen = true)}>Chargement</Button>
		</div>
		<Button size="xl" onclick={() => void ctrl.validate()}>
			Série faite
			<svg
				width="30"
				height="30"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="3.5"
				stroke-linecap="square"
				aria-hidden="true"
			>
				<path d="M4 12.5l5 5L20 6.5" />
			</svg>
		</Button>
	</div>

	<Sheet bind:open={loadingOpen} label="Chargement">
		<div class="label sh">Chargement · {cur.name}</div>
		<LoadingPanel
			{equipment}
			exercise={cur.exercise}
			from={ctrl.lastSet?.result.load ?? null}
			to={draft.load}
		/>
	</Sheet>
{/if}

<style>
	.name {
		font-size: 54px;
		margin-top: 8px;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.meta {
		font-size: 13px;
		margin-top: 6px;
	}
	.sl {
		margin-top: 12px;
	}
	.lbl-row {
		margin-top: 18px;
		margin-bottom: 8px;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.swap {
		font: 500 11px var(--f-mono);
		letter-spacing: 0.08em;
		border: 1px solid var(--line);
		padding: 3px 6px;
		border-radius: 2px;
		color: var(--dust);
	}
	.small {
		font-size: 12px;
	}
	.rl {
		margin-top: 14px;
	}
	.val {
		margin-top: 6px;
	}
	.recall {
		font-size: 12px;
		text-align: center;
		margin-top: 12px;
	}
	.dock-row {
		display: flex;
		gap: 8px;
	}
	.sh {
		margin-bottom: 12px;
	}
</style>
