<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { EXERCISES, exerciseById } from '$lib/catalog';
	import type { PickInput, PickRow } from '$lib/coach-view/pick';
	import { FREE_SESSION_MIN_SETS, appendMany, lastPerformance } from '$lib/db';
	import { type EditorItem, type EditorSet } from '$lib/exercise-editor';
	import ExerciseListEditor from '$lib/exercise-editor/ExerciseListEditor.svelte';
	import PickSheet from '$lib/exercise-editor/PickSheet.svelte';
	import { goReplace } from '$lib/nav/back';
	import { markAdded } from '$lib/past/added';
	import { buildPastSession, validatePast } from '$lib/past/build';
	import { dayChoices, dayKey, parseDay } from '$lib/past/days';
	import { PAST_PREFIX } from '$lib/past/ids';
	import { prefillSets } from '$lib/past/prefill';
	import type { ProgressionRung, SetMode } from '$lib/domain';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';
	import { getTodayStore } from '$lib/today';
	import { Button, Chip } from '$lib/ui';
	import { fmtDateLong } from '$lib/ui/format';

	interface Item extends EditorItem {
		mode: SetMode;
		restS: number;
		rung: ProgressionRung;
	}

	const store = getTodayStore();
	onMount(() => store.attach());

	const openedAt = Date.now();
	const days = dayChoices(openedAt);
	const asked = parseDay(page.url.searchParams.get('jour'), openedAt);

	let day = $state(asked ?? dayKey(openedAt));
	let otherOpen = $state(days.findIndex((d) => d.key === asked) > 1);
	let items = $state.raw<Item[]>([]);
	let openId = $state<string | null>(null);
	let picking = $state(false);
	/** Id of the exercise the picker replaces; null = it adds one. */
	let replacing = $state<string | null>(null);
	let saving = $state(false);
	let nextId = 0;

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

	function choose(id: string | null) {
		replacing = id;
		picking = true;
	}

	function pick(row: PickRow) {
		const ex = exerciseById(row.exerciseId);
		if (!ex) return;
		const item: Item = {
			id: replacing ?? `p${nextId++}`,
			exerciseId: ex.id,
			name: ex.name,
			mode: ex.mode,
			restS: row.restS,
			rung: row.suggestion.rung ?? 'reps',
			sets: prefillSets(row, lastPerformance(store.events, ex.id))
		};
		items = replacing ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item];
		openId = item.id;
		picking = false;
	}

	function reorder(ids: string[]) {
		items = ids.flatMap((id) => items.find((i) => i.id === id) ?? []);
	}

	function remove(id: string) {
		const at = items.findIndex((i) => i.id === id);
		const item = items[at];
		items = items.filter((i) => i.id !== id);
		return () => {
			items = items.toSpliced(at, 0, item);
		};
	}

	function setSets(id: string, sets: EditorSet[]) {
		items = items.map((i) => (i.id === id ? { ...i, sets } : i));
	}

	async function save() {
		if (saving) return;
		const now = Date.now();
		const exercises = items.map(({ exerciseId, mode, restS, rung, sets }) => ({
			exerciseId,
			mode,
			restS,
			rung,
			sets
		}));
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
			{#if chosen !== days[0]}
				<p class="sub when" data-testid="past-when">{fmtDateLong(chosen.at)}</p>
			{/if}
		</section>

		<section class="ex" aria-label="Exercices">
			<ExerciseListEditor
				{items}
				equipment={store.equipment}
				haptics={store.settings.feedback.haptics}
				bind:openId
				testids={{
					list: 'past-list',
					item: 'past-exercise',
					row: 'past-row',
					set: 'past-set',
					addSet: 'past-add-set',
					removeSet: 'past-remove-set',
					removeItem: 'past-remove-exercise',
					live: 'past-live'
				}}
				onreorder={reorder}
				onremove={remove}
				onsets={setSets}
				onreplace={choose}
			/>
		</section>

		{#if items.length > 0}
			<p class="sub count" data-testid="past-count">
				{setTotal}&nbsp;{setTotal > 1 ? 'séries' : 'série'} · compte comme séance à partir de
				{FREE_SESSION_MIN_SETS}.
			</p>
		{/if}
	</div>

	<div class="dock">
		{#if items.length === 0}
			<Button testid="past-add" disabled={!store.ready} onclick={() => choose(null)}>
				Ajouter un exercice
			</Button>
		{:else}
			<Button variant="ghost" testid="past-add" onclick={() => choose(null)}>+ Exercice</Button>
			<Button testid="past-save" disabled={saving} onclick={() => void save()}>Enregistrer</Button>
		{/if}
	</div>
</div>

<PickSheet
	bind:open={picking}
	{input}
	exclude={items.map((i) => i.exerciseId)}
	replacing={items.find((i) => i.id === replacing)?.exerciseId ?? null}
	onpick={pick}
/>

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
</style>
