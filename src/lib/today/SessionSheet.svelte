<!--
  « La séance » sheet (lot C1): what Préparer used to be, opened from Aujourd’hui.
  One control per job: duration chips, the exercise editor, « Remettre », « Proposer une autre séance »,
  and the dock with the one yellow « Démarrer ». The logic stays in the today store (availableMin,
  reorder, remove, restore, setSets, replace, add, start): this file is only the surface.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ZONE_LABEL } from '$lib/coach/zones';
	import { appendMany } from '$lib/db';
	import type { BodyZone, Readiness } from '$lib/domain';
	import { pulseWith } from '$lib/device/haptics';
	import {
		Button,
		Chip,
		CoachBadge,
		Icon,
		ListRow,
		Sheet,
		STR,
		TextAction,
		WhySheet,
		scrollFade,
		Zone,
		fmt
	} from '$lib/ui';
	import type { PickInput, PickRow } from '$lib/coach-view/pick';
	import { EXERCISES } from '$lib/catalog';
	import {
		entryFromPick,
		toEditorSets,
		type EditorItem,
		type EditorSet
	} from '$lib/exercise-editor';
	import ExerciseListEditor from '$lib/exercise-editor/ExerciseListEditor.svelte';
	import PickSheet from '$lib/exercise-editor/PickSheet.svelte';
	import { coachDelta } from '../../routes/seance/seance-view';
	import type { TodayStore } from './store.svelte';
	import type { TodayRow } from './today';

	let { open = $bindable(false), store }: { open?: boolean; store: TodayStore } = $props();

	const PRESETS = [20, 30, 45, 60];
	const FORMS: { id: Readiness; label: string }[] = [
		{ id: 'fresh', label: 'En forme' },
		{ id: 'normal', label: 'Normal' },
		{ id: 'tired', label: 'Fatigué' }
	];
	const PAIN_ZONES: BodyZone[] = [
		'shoulder',
		'elbow',
		'wrist',
		'lower_back',
		'upper_back',
		'neck',
		'hip',
		'knee',
		'ankle'
	];

	let painOpen = $state(false);
	let zones = $state<BodyZone[]>([]);

	// The panel opens at the bottom of the list: bring it into view.
	const reveal = (node: HTMLElement) => node.scrollIntoView({ block: 'nearest' });

	function toggleZone(z: BodyZone) {
		zones = zones.includes(z) ? zones.filter((x) => x !== z) : [...zones, z];
	}

	async function lighten() {
		await appendMany(
			zones.map((zone) => ({
				type: 'CautionReported' as const,
				payload: { zone, exerciseId: null }
			}))
		);
		zones = [];
		painOpen = false;
		live = 'Zone notée\u00a0: la séance est allégée.';
	}

	const view = $derived(store.view);
	const minutes = $derived(store.availableMin ?? store.profile?.sessionMinutes ?? 30);
	const rows = $derived(view?.rows ?? []);
	const gone = $derived(view?.removed ?? []);
	const count = $derived(view?.entries.length ?? 0);
	const cautions = $derived(view?.checks.filter((c) => c.kind === 'caution') ?? []);
	const rowOf = (blockId: string) => rows.find((r) => r.blockId === blockId);
	const items = $derived<EditorItem[]>(
		(view?.entries ?? []).map((e) => ({
			id: e.key,
			exerciseId: e.block.exerciseId,
			name: rowOf(e.block.blockId)?.name ?? 'Exercice retiré',
			sub: rowOf(e.block.blockId)?.scheme,
			sets: toEditorSets(e.block)
		}))
	);
	const entryOf = (key: string) => view?.entries.find((e) => e.key === key);
	const rowOfKey = (key: string) => rowOf(entryOf(key)?.block.blockId ?? '');

	let openId = $state<string | null>(null);
	let live = $state('');
	let picking = $state(false);
	/** Key of the exercise the picker replaces; null = it adds one. */
	let replacing = $state<string | null>(null);
	const pickInput = $derived<PickInput>({
		ctx: {
			now: store.now,
			events: store.events,
			catalog: EXERCISES,
			equipment: store.equipment,
			settings: store.settings
		},
		equipment: store.equipment,
		sessionId: null
	});

	function choose(key: string | null) {
		replacing = key;
		picking = true;
	}

	function pick(row: PickRow) {
		if (replacing) {
			store.replace(replacing, { ...entryFromPick(row), key: replacing });
			live = `Remplacé par ${row.name}`;
			openId = replacing;
		} else {
			openId = store.add(entryFromPick(row));
			live = `${row.name} ajouté`;
		}
		picking = false;
		pulseWith(store.settings.feedback.haptics, 'validate');
	}

	function remove(key: string) {
		store.remove(key);
		return () => store.restore(key);
	}

	function setSets(key: string, sets: EditorSet[]) {
		const e = entryOf(key);
		if (e) store.setSets(key, e.block.exerciseId, sets);
	}

	let whyRow = $state<TodayRow | null>(null);
	let whyOpen = $state(false);
	const whySuggestion = $derived(
		view?.suggestions.find((s) => s.id === whyRow?.suggestionId) ?? null
	);

	$effect(() => {
		if (open) return;
		openId = null;
		live = '';
		picking = false;
		painOpen = false;
		zones = [];
	});

	function setMinutes(v: number) {
		if (v === minutes) return;
		store.availableMin = v;
		pulseWith(store.settings.feedback.haptics, 'slider');
	}

	function openWhy(r: TodayRow) {
		whyRow = r;
		whyOpen = true;
	}

	function delta(r: TodayRow): string | null {
		const s = view?.suggestions.find((x) => x.id === r.suggestionId);
		return coachDelta(s, store.equipment);
	}

	async function freeSession() {
		open = false;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string
		await goto(`${resolve('/seance')}?libre`);
	}

	async function start() {
		if (await store.start()) {
			open = false;
			await goto(resolve('/seance'));
		}
	}
</script>

<Sheet bind:open detent="full" column label="La séance">
	{#if view}
		<div class="ss" data-testid="session-sheet">
			<header class="ss-head">
				<div class="t-label">La séance</div>
				<h2 class="ss-name" data-testid="sheet-name">{view.plan.name}</h2>
			</header>
			<div class="ss-chips" role="radiogroup" aria-label="Durée de la séance">
				{#each PRESETS as p (p)}
					<Chip text selected={minutes === p} testid={`min-${p}`} onclick={() => setMinutes(p)}>
						{p}&nbsp;min
					</Chip>
				{/each}
			</div>
			<p class="ss-sum" data-testid="estimated">
				~{view.plan.estimatedMin}&nbsp;min · {count}&nbsp;exercice{count > 1 ? 's' : ''}
			</p>

			<div class="ss-scroll" use:scrollFade={{ axis: 'y' }}>
				<div class="ss-forms" role="radiogroup" aria-label="Forme du jour">
					{#each FORMS as f (f.id)}
						<Chip
							text
							selected={store.readiness === f.id}
							testid={`sheet-form-${f.id}`}
							onclick={() => store.setReadiness(f.id)}
						>
							{f.label}
						</Chip>
					{/each}
				</div>
				{#each cautions as c (c.text)}
					<p class="t-small ss-caution" data-testid="sheet-caution">
						<Icon name="alert" size={18} /><span>{c.text}</span>
					</p>
				{/each}
				<ExerciseListEditor
					{items}
					equipment={store.equipment}
					haptics={store.settings.feedback.haptics}
					bind:openId
					bind:live
					onreorder={(ids) => store.reorder(ids)}
					onremove={remove}
					onsets={setSets}
					onreplace={choose}
					onadd={() => choose(null)}
				>
					{#snippet trailing(item)}
						{@const r = rowOfKey(item.id)}
						{#if r}
							<button
								type="button"
								class="ss-val"
								aria-label={`${r.value}, pourquoi cette valeur ?`}
								data-testid="row-why"
								onclick={() => openWhy(r)}
							>
								{r.value}
							</button>
							{#if delta(r)}
								<CoachBadge text={delta(r) ?? ''} onclick={() => openWhy(r)} />
							{/if}
						{/if}
					{/snippet}
				</ExerciseListEditor>
				{#if gone.length}
					<Zone kicker label="Retirés" icon="delete" testid="removed-zone">
						{#each gone as g (g.entry.key)}
							<ListRow
								title={rows[g.index]?.name ?? 'Exercice retiré'}
								sub={fmt(STR['L-28'].text, { min: minutes })}
								wrap
								testid="removed-row"
							>
								{#snippet trailing()}
									<TextAction
										label={STR['L-28'].action}
										align="end"
										testid="restore"
										onclick={() => store.restore(g.entry.key)}
									/>
								{/snippet}
							</ListRow>
						{/each}
					</Zone>
				{/if}

				<TextAction
					label={painOpen ? 'Fermer' : 'Une gêne quelque part ?'}
					testid="pain-toggle"
					onclick={() => (painOpen = !painOpen)}
				/>
				{#if painOpen}
					<div class="ss-pain" data-testid="pain-panel" use:reveal>
						<div class="t-label">{STR['L-29'].question}</div>
						<div class="ss-zones" role="group" aria-label={STR['L-29'].question}>
							{#each PAIN_ZONES as z (z)}
								<Chip
									text
									role="button"
									selected={zones.includes(z)}
									testid={`pain-${z}`}
									onclick={() => toggleZone(z)}
								>
									{ZONE_LABEL[z]}
								</Chip>
							{/each}
						</div>
						{#if zones.length}
							<p class="t-small">
								Les exercices qui sollicitent {zones.length > 1 ? 'ces zones' : 'cette zone'} sont allégés
								pendant 2&nbsp;semaines.
							</p>
							<Button variant="ghost" testid="pain-apply" onclick={lighten}>Alléger</Button>
						{/if}
					</div>
				{/if}
				<TextAction
					label="Proposer une autre séance"
					testid="regenerate"
					onclick={() => store.regenerate()}
				/>
				<button type="button" class="ss-free" data-testid="free-session" onclick={freeSession}>
					<Icon name="tune" size={20} />{STR['L-34'].free}
				</button>
			</div>

			<div class="ss-dock">
				<Button variant="primary" size="xl" testid="sheet-start" onclick={start}>Démarrer</Button>
			</div>
		</div>
	{/if}
</Sheet>

<WhySheet
	bind:open={whyOpen}
	suggestion={whySuggestion}
	exerciseId={whyRow?.exerciseId ?? null}
	name={whyRow?.name ?? ''}
	equipment={store.equipment}
	events={store.events}
	canResolve={false}
	fallback={whyRow && whyRow.suggestionId === null
		? 'Valeur choisie par toi.'
		: 'Valeur reprise de ta dernière séance.'}
/>

<PickSheet
	bind:open={picking}
	input={pickInput}
	exclude={view?.entries.map((e) => e.block.exerciseId) ?? []}
	replacing={replacing ? (entryOf(replacing)?.block.exerciseId ?? null) : null}
	onpick={pick}
/>

<style>
	.ss {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.ss-head {
		flex: none;
		display: grid;
		gap: var(--s-1);
	}
	.ss-name {
		margin: 0;
		font: var(--t-h2);
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}
	.ss-chips {
		flex: none;
		display: flex;
		gap: var(--s-2);
		margin-top: var(--s-3);
	}
	.ss-chips :global(.chip) {
		flex: 1;
		height: var(--hit-min);
	}
	.ss-sum {
		flex: none;
		margin: var(--s-2) 0 var(--s-2);
		font: 500 15px/1.4 var(--f-txt);
		color: var(--dust);
	}
	.ss-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.ss-val {
		display: grid;
		place-items: center end;
		min-width: var(--hit-min);
		min-height: var(--hit-min);
		font: 800 22px/1 var(--f-num);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--bone);
	}
	/* Same look as TextAction, with its pictogram (TextAction has no icon slot). */
	.ss-free {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		min-height: var(--hit-min);
		margin-left: calc(var(--s-2) * -1);
		padding: 0 var(--s-2);
		font: 600 15px/1.2 var(--f-txt);
		color: var(--bone);
	}
	.ss-dock {
		flex: none;
		padding-top: var(--s-3);
		border-top: 1px solid var(--line);
	}
	.ss-forms {
		display: flex;
		gap: var(--s-2);
		margin-bottom: var(--s-2);
	}
	.ss-forms :global(.chip) {
		flex: 1;
		height: var(--hit-min);
	}
	.ss-caution {
		display: flex;
		gap: var(--s-2);
		margin: 0 0 var(--s-2);
		color: var(--caution);
	}
	.ss-pain {
		display: grid;
		gap: var(--s-3);
		padding-block: var(--s-3);
	}
	.ss-zones {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--s-2);
	}
	.ss-zones :global(.chip) {
		height: var(--hit-min);
		padding: 0 var(--s-1);
	}
</style>
