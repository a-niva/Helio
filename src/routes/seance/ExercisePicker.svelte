<script lang="ts">
	/**
	 * S27: exercise picker of the free session (SEANCE-LIBRE.md §5). Content only: PickScreen (S28)
	 * shows it full screen, the sheets of S23 / S10 / S09 wrap it in a `Sheet`. A tap on a row picks.
	 * No --action here: the rows are the actions.
	 */
	import { resolve } from '$app/paths';
	import { EXERCISES, exerciseById } from '$lib/catalog';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import { MUSCLE_LABEL } from '$lib/coach/zones';
	import {
		familyChips,
		familyRows,
		proposedRows,
		recentRows,
		rowsFor,
		withCautions,
		type PickInput,
		type PickRow
	} from '$lib/coach-view';
	import type { BodyZone } from '$lib/domain';
	import type { FamilyId } from '$lib/domain/ext-prefs';
	import { filterLibrary, modeText } from '$lib/progress';
	import { asRoute } from '$lib/settings/nav';
	import { getSessionController } from '$lib/session';
	import { Chip, Icon, TextAction, Zone, scrollFade } from '$lib/ui';
	import type { IconName } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';

	let {
		mode,
		onpick,
		zones = [],
		exclude = null
	}: {
		mode: 'start' | 'next' | 'add' | 'replace';
		onpick: (row: PickRow) => void;
		/** Zones under caution for this pick (S09, reason « Douleur »). */
		zones?: BodyZone[];
		/** Exercise that cannot be picked (the one being replaced). */
		exclude?: string | null;
	} = $props();

	const ctrl = getSessionController();

	let family = $state<FamilyId | null>(null);
	let query = $state('');
	// choosing what to do is typing its name; replacing shows the alternatives first
	const searchFirst = $derived(mode !== 'replace');
	let asked = $state(false);
	const searching = $derived(searchFirst || asked);

	const input = $derived<PickInput>({
		ctx: withCautions(
			{
				now: Date.now(),
				events: ctrl.events,
				catalog: EXERCISES,
				equipment: ctrl.equipment,
				settings: ctrl.settings
			},
			zones,
			exclude ?? ''
		),
		equipment: ctrl.equipment,
		sessionId: ctrl.session?.sessionId ?? null
	});

	const keep = (rows: PickRow[]) => rows.filter((r) => r.exerciseId !== exclude);

	const title = $derived(
		mode === 'start'
			? STR['L-32']
			: mode === 'next'
				? STR['L-33']
				: mode === 'add'
					? STR['L-34'].add
					: STR['L-34'].replace
	);
	const proposed = $derived(mode === 'replace' ? [] : keep(proposedRows(input)));
	const recent = $derived(
		keep(
			recentRows(
				input,
				proposed.map((r) => r.exerciseId)
			)
		)
	);
	const chips = $derived(familyChips(input));
	const famRows = $derived(family ? keep(familyRows(input, family)) : []);
	const found = $derived(
		searching && query.trim()
			? keep(
					rowsFor(
						input,
						filterLibrary(EXERCISES, ctrl.equipment, {
							query,
							feasibleOnly: true,
							muscles: new Set()
						}).map((x) => x.id)
					)
				)
			: null
	);

	function lower(t: string): string {
		return t.charAt(0).toLowerCase() + t.slice(1);
	}

	function plain(row: PickRow): string {
		const ex = exerciseById(row.exerciseId);
		return ex ? `${MUSCLE_LABEL[ex.primary[0]]} · ${lower(modeText(ex))}` : '';
	}

	function pick(row: PickRow) {
		ctrl.pulse('validate');
		onpick(row);
	}

	function toggleFamily(id: FamilyId) {
		ctrl.pulse('stepper');
		family = family === id ? null : id;
	}

	function fold() {
		query = '';
		asked = false;
	}

	function focusOnMount(node: HTMLInputElement) {
		node.focus();
	}
</script>

{#snippet line(row: PickRow, coachWhy: boolean)}
	{@const ex = exerciseById(row.exerciseId)}
	<button
		type="button"
		class="xp-row"
		data-testid="pick-row"
		data-exercise-id={row.exerciseId}
		aria-label={`Choisir ${row.name}, ${row.value}`}
		onclick={() => pick(row)}
	>
		<span class="xp-ico" aria-hidden="true">
			{#if ex}<Icon name={exerciseIcon(ex)} size={24} />{/if}
		</span>
		<span class="xp-text">
			<span class="xp-name">{row.name}</span>
			{#if coachWhy && row.why}
				<span class="xp-sub xp-coach">{row.why}</span>
			{:else if row.doneSets > 0}
				<span class="xp-sub">
					Déjà fait · {row.doneSets}&nbsp;{row.doneSets > 1 ? 'séries' : 'série'}
				</span>
			{:else}
				<span class="xp-sub">{plain(row)}</span>
			{/if}
			{#if row.caution}
				<span class="xp-sub xp-caution"><Icon name="alert" size={16} />Prudence</span>
			{/if}
		</span>
		<span class="xp-val" aria-hidden="true">{row.value}</span>
	</button>
{/snippet}

<div class="xp" data-testid="exercise-picker">
	<div class="xp-head">
		<h1 class="xp-title" data-testid="pick-title">
			<!-- no break inside a word: « commences-tu » stays whole -->
			{#each title.split(' ') as word, i (i)}{i ? ' ' : ''}<span class="xp-word">
					{word}
				</span>{/each}
		</h1>
		{#if !searchFirst}
			<button
				type="button"
				class="xp-search-btn"
				data-testid="pick-search"
				aria-label="Chercher un exercice"
				aria-expanded={searching}
				onclick={() => (searching ? fold() : (asked = true))}
			>
				<Icon name={searching ? 'close' : 'search'} size={24} />
			</button>
		{/if}
	</div>

	{#if searching}
		<div class="xp-searchbox">
			<span class="xp-search-ico"><Icon name="search" size={20} /></span>
			<input
				class="xp-search"
				type="search"
				placeholder="Chercher un exercice"
				aria-label="Chercher un exercice"
				data-testid="pick-search-input"
				bind:value={query}
				use:focusOnMount
			/>
		</div>
	{/if}

	<div class="xp-results" aria-live="polite">
		{#if found}
			{#if found.length === 0}
				<div class="xp-empty" data-testid="pick-search-empty">
					<p>Aucun exercice ne correspond.</p>
					<TextAction label="Effacer" onclick={() => (query = '')} />
				</div>
			{:else}
				<div data-testid="pick-found">
					{#each found as row (row.exerciseId)}{@render line(row, false)}{/each}
				</div>
			{/if}
		{:else}
			{#if recent.length}
				<div class="xp-zone">
					<Zone kicker label="Récents" icon="history" testid="pick-recent">
						{#each recent as row (row.exerciseId)}{@render line(row, false)}{/each}
					</Zone>
				</div>
			{/if}

			{#if proposed.length}
				<div class="xp-zone xp-prop">
					<Zone kicker label="Proposé" icon="coach" testid="pick-proposed">
						{#each proposed as row (row.exerciseId)}{@render line(row, true)}{/each}
					</Zone>
				</div>
			{/if}
			<div class="xp-fams" role="radiogroup" aria-label="Familles" use:scrollFade={{ axis: 'x' }}>
				{#each chips as c (c.id)}
					<span class="xp-chip">
						<Chip
							text
							selected={family === c.id}
							testid={`pick-family-${c.id}`}
							onclick={() => toggleFamily(c.id)}
						>
							<Icon name={c.icon as IconName} size={20} />{c.title}
						</Chip>
					</span>
				{/each}
			</div>
			{#if family}
				<div data-testid="pick-family-rows">
					{#each famRows as row (row.exerciseId)}{@render line(row, false)}{:else}
						<div class="xp-empty" data-testid="pick-family-empty">
							<p>{STR['L-35']}</p>
							<TextAction label="Mon matériel" href={resolve(asRoute('/materiel'))} />
						</div>
					{/each}
				</div>
			{/if}
		{/if}
	</div>
</div>

<style>
	.xp {
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding-bottom: var(--s-4);
	}
	.xp-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--s-3);
		margin: var(--s-2) 0 var(--s-4);
	}
	.xp-title {
		flex: 1;
		min-width: 0;
		margin: 0;
		font: var(--t-h1);
		/* 48 px would need 3 lines for L-32 at 360 px */
		font-size: 32px;
		hyphens: none;
		text-transform: uppercase;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.xp-word {
		white-space: nowrap;
	}
	.xp-search-btn {
		flex: none;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border: var(--b-2) solid var(--outline);
		border-radius: var(--r-1);
		color: var(--bone);
	}
	.xp-search-btn:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.xp-searchbox {
		position: relative;
		margin-bottom: var(--s-4);
	}
	.xp-search-ico {
		position: absolute;
		left: var(--s-3);
		top: 50%;
		transform: translateY(-50%);
		display: grid;
		color: var(--dust);
		pointer-events: none;
	}
	.xp-search {
		width: 100%;
		min-height: var(--hit-session);
		padding: 0 var(--s-3) 0 calc(var(--s-3) + 20px + var(--s-2));
		background: var(--slab);
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		color: var(--bone);
		font: var(--t-body);
	}
	.xp-search:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.xp-zone + .xp-zone {
		margin-top: var(--gap-section);
	}
	.xp-prop :global(.cz.kicker .cz-label) {
		color: var(--coach);
	}
	.xp-fams {
		display: flex;
		gap: var(--s-2);
		overflow-x: auto;
		scrollbar-width: none;
		margin: var(--gap-section) 0 var(--s-3);
	}
	.xp-fams::-webkit-scrollbar {
		display: none;
	}
	.xp-chip {
		flex: none;
		display: flex;
	}
	.xp-chip :global(.chip) {
		min-width: 0;
		white-space: nowrap;
	}
	.xp-row {
		display: flex;
		align-items: center;
		gap: var(--lead-gap);
		width: 100%;
		min-height: var(--hit-session);
		padding: var(--s-2) 0;
		color: var(--bone);
		text-align: left;
	}
	/* R2: thin rule between two rows, owned by the second, inset to the text column */
	.xp-row + .xp-row {
		background: var(--rule-inset);
	}
	.xp-row:focus-visible {
		outline: 3px solid var(--bone);
		outline-offset: 2px;
	}
	.xp-ico {
		flex: none;
		width: var(--lead);
		display: grid;
		justify-items: start;
		color: var(--dust);
	}
	.xp-text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.xp-name {
		font: var(--t-item);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.xp-sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.xp-coach {
		color: var(--coach);
	}
	.xp-caution {
		display: inline-flex;
		align-items: center;
		gap: var(--s-1);
		color: var(--caution);
	}
	.xp-val {
		flex: none;
		max-width: 40%;
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
		color: var(--coach);
		text-align: right;
	}
	.xp-empty {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--s-2);
		padding: var(--s-3) 0;
		font: var(--t-body);
	}
	.xp-empty p {
		margin: 0;
	}
</style>
