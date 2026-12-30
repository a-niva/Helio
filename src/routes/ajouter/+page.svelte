<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { achievableLoads, EXERCISES, exerciseById } from '$lib/catalog';
	import type { PickInput, PickRow } from '$lib/coach-view/pick';
	import { FREE_SESSION_MIN_SETS, appendMany, lastPerformance } from '$lib/db';
	import { goReplace } from '$lib/nav/back';
	import { markAdded } from '$lib/past/added';
	import { buildPastSession, validatePast, type PastSet } from '$lib/past/build';
	import { dayChoices, dayKey, parseDay } from '$lib/past/days';
	import { PAST_PREFIX } from '$lib/past/ids';
	import { prefillSets } from '$lib/past/prefill';
	import type { ProgressionRung, SetMode } from '$lib/domain';
	import { bandLabel } from '$lib/session/format';
	import { pulseStepper } from '$lib/settings/feedback';
	import MiniStepper from '$lib/settings/MiniStepper.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';
	import { getTodayStore } from '$lib/today';
	import { Button, Chip, Icon, Sheet, TextAction } from '$lib/ui';
	import { fmtDateLong } from '$lib/ui/format';
	import LoadStepper from '../seance/LoadStepper.svelte';
	import ExerciseList from './ExerciseList.svelte';

	interface Item {
		exerciseId: string;
		name: string;
		mode: SetMode;
		restS: number;
		rung: ProgressionRung;
		sets: (PastSet & { key: number })[];
	}

	const store = getTodayStore();
	onMount(() => store.attach());

	const openedAt = Date.now();
	const days = dayChoices(openedAt);
	const asked = parseDay(page.url.searchParams.get('jour'), openedAt);

	let day = $state(asked ?? dayKey(openedAt));
	let otherOpen = $state(days.findIndex((d) => d.key === asked) > 1);
	let items = $state<Item[]>([]);
	let picking = $state(false);
	let saving = $state(false);
	let nextKey = 0;

	const setTotal = $derived(items.reduce((n, i) => n + i.sets.length, 0));
	const chosen = $derived(days.find((d) => d.key === day) ?? days[0]);
	const older = $derived(days.indexOf(chosen) > 1);
	const input = $derived<PickInput>({
		ctx: {
			now: openedAt,
			events: store.events,
			catalog: EXERCISES,
			equipment: store.equipment,
			settings: store.settings
		},
		equipment: store.equipment,
		sessionId: null
	});

	function chooseDay(key: string) {
		day = key;
		otherOpen = false;
	}

	function add(row: PickRow) {
		const ex = exerciseById(row.exerciseId);
		if (!ex) return;
		const sets = prefillSets(row, lastPerformance(store.events, ex.id));
		items.push({
			exerciseId: ex.id,
			name: ex.name,
			mode: ex.mode,
			restS: row.restS,
			rung: row.suggestion.rung ?? 'reps',
			sets: sets.map((s) => ({ ...s, key: nextKey++ }))
		});
		picking = false;
	}

	function addSet(item: Item) {
		const last = item.sets[item.sets.length - 1];
		item.sets.push({ ...$state.snapshot(last), key: nextKey++ });
	}

	const hasBands = (item: Item) => {
		const ex = exerciseById(item.exerciseId);
		return ex?.loadKind === 'band' ? achievableLoads(store.equipment, ex) : [];
	};

	async function save() {
		if (saving) return;
		const now = Date.now();
		const exercises = $state
			.snapshot(items)
			.map((i) => ({ ...i, sets: i.sets.map(({ load, reps, holdS }) => ({ load, reps, holdS })) }));
		if (validatePast({ day, now, exercises })) return;
		saving = true;
		try {
			const sessionId = `${PAST_PREFIX}${crypto.randomUUID()}`;
			await appendMany(buildPastSession({ sessionId, day, now, exercises }));
			markAdded(sessionId);
			await goReplace(`/historique?s=${sessionId}`);
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head><title>Helio — ajouter une séance</title></svelte:head>

<div class="l11" data-testid="ajouter">
	<TopBar title="Ajouter une séance" backHref="/historique" testid="title" />
	<div class="scroll">
		<section aria-label="Jour de la séance">
			<div class="days" role="radiogroup" aria-label="Jour de la séance">
				{#each days.slice(0, 2) as d (d.key)}
					<span class="day">
						<Chip
							text
							selected={day === d.key}
							testid={`past-day-${d.key}`}
							onclick={() => chooseDay(d.key)}
						>
							{d.label}
						</Chip>
					</span>
				{/each}
				<span class="day">
					<Chip
						text
						role="button"
						selected={older}
						testid="past-day-other"
						onclick={() => (otherOpen = !otherOpen)}
					>
						Autre jour
					</Chip>
				</span>
			</div>
			{#if otherOpen}
				<div class="grid" role="radiogroup" aria-label="Autre jour">
					{#each days.slice(2) as d (d.key)}
						<span class="day">
							<Chip
								text
								selected={day === d.key}
								testid={`past-day-${d.key}`}
								onclick={() => chooseDay(d.key)}
							>
								{d.label}
							</Chip>
						</span>
					{/each}
				</div>
			{/if}
			<p class="sub when" data-testid="past-when">{fmtDateLong(chosen.at)}</p>
		</section>

		{#each items as item, i (item.exerciseId)}
			{@const bands = hasBands(item)}
			<section class="ex" data-testid="past-exercise" aria-label={item.name}>
				<h2 class="ex-name">{item.name}</h2>
				{#if item.sets[0].load.kind === 'implement' && item.sets[0].load.count === 2}
					<p class="sub">Charge par haltère</p>
				{/if}
				{#each item.sets as set, k (set.key)}
					<div class="set" role="group" aria-label={`Série ${k + 1}`} data-testid="past-set">
						<div class="set-head">
							<span class="t-label">Série {k + 1}</span>
							{#if item.sets.length > 1}
								<button
									type="button"
									class="remove press-c"
									aria-label={`Retirer la série ${k + 1}`}
									data-testid="past-remove-set"
									onclick={() => item.sets.splice(k, 1)}
								>
									<Icon name="close" size={20} />
								</button>
							{/if}
						</div>
						{#if item.mode === 'isometric'}
							<MiniStepper
								label={`Durée, série ${k + 1}`}
								value={set.holdS ?? 0}
								min={5}
								max={600}
								step={5}
								unit="s"
								onchange={(v) => (set.holdS = v)}
							/>
						{:else}
							<MiniStepper
								label={`Reps, série ${k + 1}`}
								value={set.reps ?? 0}
								min={1}
								max={99}
								step={1}
								unit="reps"
								onchange={(v) => (set.reps = v)}
							/>
						{/if}
						{#if bands.length > 1}
							<div class="bands" role="radiogroup" aria-label={`Élastique, série ${k + 1}`}>
								{#each bands as band (band.kind === 'band' ? band.levelId : '')}
									{#if band.kind === 'band'}
										<span class="day">
											<Chip
												text
												selected={set.load.kind === 'band' && set.load.levelId === band.levelId}
												onclick={() => (set.load = band)}
											>
												{bandLabel(store.equipment, band.levelId)}
											</Chip>
										</span>
									{/if}
								{/each}
							</div>
						{:else}
							<div class="compact">
								<LoadStepper
									exercise={exerciseById(item.exerciseId)}
									equipment={store.equipment}
									load={set.load}
									haptic={() => pulseStepper(store.settings.feedback.haptics)}
									onchange={(load) => (set.load = load)}
								/>
							</div>
						{/if}
					</div>
				{/each}
				<div class="ex-actions">
					<TextAction label="+ Série" testid="past-add-set" onclick={() => addSet(item)} />
					<TextAction
						label="Retirer l’exercice"
						ariaLabel={`Retirer ${item.name}`}
						tone="danger"
						align="end"
						testid="past-remove-exercise"
						onclick={() => items.splice(i, 1)}
					/>
				</div>
			</section>
		{/each}
		{#if items.length > 0}
			<p class="sub count" data-testid="past-count">
				{setTotal}&nbsp;{setTotal > 1 ? 'séries' : 'série'} · compte comme séance à partir de
				{FREE_SESSION_MIN_SETS}.
			</p>
		{/if}
	</div>

	<div class="dock">
		{#if items.length === 0}
			<Button testid="past-add" disabled={!store.ready} onclick={() => (picking = true)}>
				Ajouter un exercice
			</Button>
		{:else}
			<Button variant="ghost" testid="past-add" onclick={() => (picking = true)}>+ Exercice</Button>
			<Button testid="past-save" disabled={saving} onclick={() => void save()}>Enregistrer</Button>
		{/if}
	</div>
</div>

<Sheet bind:open={picking} detent="full" label="Choisir un exercice" title="Exercice">
	<ExerciseList {input} exclude={items.map((i) => i.exerciseId)} onpick={add} />
</Sheet>

<style>
	.days {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
		padding-top: var(--s-3);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--s-2);
		margin-top: var(--s-2);
	}
	.day {
		display: flex;
		flex: 1 1 auto;
		min-width: 0;
	}
	.grid .day :global(.chip) {
		padding: 0 var(--s-1);
	}
	.count {
		margin: var(--s-4) 0 0;
	}
	.when {
		margin: var(--s-3) 0 0;
	}
	.ex {
		margin-top: var(--gap-section);
		min-width: 0;
	}
	.ex-name {
		margin: 0;
		font: var(--t-item);
		overflow-wrap: anywhere;
	}
	.set {
		display: grid;
		gap: var(--s-2);
		padding: var(--s-3) 0;
		border-bottom: 1px solid var(--line);
	}
	.set-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: var(--hit-min);
	}
	.remove {
		width: var(--hit-min);
		height: var(--hit-min);
		display: grid;
		place-items: center;
		color: var(--dust);
	}
	.bands {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
	}
	.compact :global(.sq) {
		width: var(--hit-min);
		height: var(--hit-min);
		font-size: 22px;
	}
	.compact :global(.big) {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
	}
	.compact :global(small) {
		font: var(--t-data);
		margin-left: var(--s-1);
	}
	.ex-actions {
		display: flex;
		justify-content: space-between;
		gap: var(--s-3);
	}
</style>
