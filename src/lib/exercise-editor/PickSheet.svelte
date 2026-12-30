<!--
  Choosing an exercise, to add it or to put it in place of another. Lighter than the session picker
  (S27), which needs a live session controller.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { EXERCISES, exerciseById } from '$lib/catalog';
	import { filterLibrary } from '$lib/progress';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import { coachEngine } from '$lib/coach';
	import {
		familyChips,
		familyRows,
		recentRows,
		rowsFor,
		type PickInput,
		type PickRow
	} from '$lib/coach-view/pick';
	import type { FamilyId } from '$lib/domain/ext-prefs';
	import { asRoute } from '$lib/settings/nav';
	import { Chip, Icon, Sheet, TextAction, Zone } from '$lib/ui';
	import type { IconName } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';

	let {
		open = $bindable(false),
		input,
		exclude,
		replacing = null,
		onpick
	}: {
		open?: boolean;
		input: PickInput;
		/** Exercises already in the session. */
		exclude: string[];
		/** Exercise being replaced: the coach's alternatives come first. */
		replacing?: string | null;
		onpick: (row: PickRow) => void;
	} = $props();

	let family = $state<FamilyId | null>(null);
	let query = $state('');
	$effect(() => {
		if (!open) {
			family = null;
			query = '';
		}
	});

	const found = $derived(
		open && query.trim()
			? rowsFor(
					input,
					filterLibrary(EXERCISES, input.equipment, {
						query,
						feasibleOnly: true,
						muscles: new Set()
					}).map((x) => x.id)
				).filter((r) => !exclude.includes(r.exerciseId))
			: null
	);

	const alternatives = $derived(
		open && replacing
			? rowsFor(
					input,
					coachEngine
						.alternatives(input.ctx, replacing, null)
						.map((a) => a.exerciseId)
						.filter((id) => !exclude.includes(id))
						.slice(0, 3)
				)
			: []
	);
	const recent = $derived(open ? recentRows(input, exclude) : []);
	const chips = $derived(open ? familyChips(input) : []);
	const rows = $derived(
		family ? familyRows(input, family).filter((r) => !exclude.includes(r.exerciseId)) : []
	);
</script>

{#snippet line(row: PickRow)}
	{@const ex = exerciseById(row.exerciseId)}
	<button
		type="button"
		class="pl-row press-c"
		data-testid="past-pick-row"
		data-exercise-id={row.exerciseId}
		aria-label={`Choisir ${row.name}`}
		onclick={() => onpick(row)}
	>
		<span class="pl-ico" aria-hidden="true">
			{#if ex}<Icon name={exerciseIcon(ex)} size={24} />{/if}
		</span>
		<span class="pl-name">{row.name}</span>
	</button>
{/snippet}

<Sheet
	bind:open
	detent="full"
	label="Choisir un exercice"
	title={replacing ? 'Remplacer' : 'Exercice'}
>
	<div class="pl" data-testid="past-picker">
		<input
			class="pl-search"
			type="search"
			placeholder="Chercher un exercice"
			aria-label="Chercher un exercice"
			data-testid="past-search"
			bind:value={query}
		/>
		{#if found}
			{#each found as row (row.exerciseId)}
				{@render line(row)}
			{:else}
				<p class="pl-empty">Aucun exercice ne correspond.</p>
			{/each}
		{:else}
			{#if alternatives.length}
				<Zone label="À la place" icon="swap">
					{#each alternatives as row (row.exerciseId)}{@render line(row)}{/each}
				</Zone>
			{/if}
			{#if recent.length}
				<Zone label="Récents" icon="history">
					{#each recent as row (row.exerciseId)}{@render line(row)}{/each}
				</Zone>
			{/if}
			<div class="pl-fams" role="radiogroup" aria-label="Familles">
				{#each chips as c (c.id)}
					<span class="pl-chip">
						<Chip
							text
							selected={family === c.id}
							testid={`past-family-${c.id}`}
							onclick={() => (family = family === c.id ? null : c.id)}
						>
							<Icon name={c.icon as IconName} size={20} />{c.title}
						</Chip>
					</span>
				{/each}
			</div>
			{#if family}
				<div>
					{#each rows as row (row.exerciseId)}
						{@render line(row)}
					{:else}
						<p class="pl-empty">{STR['L-35']}</p>
						<TextAction label="Mon matériel" href={resolve(asRoute('/materiel'))} />
					{/each}
				</div>
			{/if}
		{/if}
	</div>
</Sheet>

<style>
	.pl-search {
		width: 100%;
		min-height: var(--hit-session);
		padding: 0 var(--s-3);
		background: var(--slab);
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		color: var(--bone);
		font: var(--t-body);
	}
	.pl-search:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.pl {
		display: grid;
		gap: var(--s-4);
		min-width: 0;
	}
	.pl-fams {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
	}
	.pl-chip {
		display: flex;
		flex: 1 1 auto;
	}
	.pl-row {
		display: flex;
		align-items: center;
		gap: var(--lead-gap);
		width: 100%;
		min-height: var(--hit-session);
		padding: var(--s-2) 0;
		text-align: left;
		color: var(--bone);
	}
	.pl-row:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	.pl-ico {
		flex: none;
		width: var(--lead);
		display: grid;
		color: var(--dust);
	}
	.pl-name {
		flex: 1;
		min-width: 0;
		font: var(--t-item);
		overflow-wrap: anywhere;
	}
	.pl-empty {
		margin: 0 0 var(--s-2);
		font: var(--t-body);
	}
</style>
