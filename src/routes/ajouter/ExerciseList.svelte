<script lang="ts">
	/* Light picker for a past session: the session picker (S27) needs a live session controller. */
	import { resolve } from '$app/paths';
	import { exerciseById } from '$lib/catalog';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import {
		familyChips,
		familyRows,
		recentRows,
		type PickInput,
		type PickRow
	} from '$lib/coach-view';
	import type { FamilyId } from '$lib/domain/ext-prefs';
	import { asRoute } from '$lib/settings/nav';
	import { Chip, Icon, TextAction, Zone } from '$lib/ui';
	import type { IconName } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';

	let {
		input,
		exclude,
		onpick
	}: {
		input: PickInput;
		/** Exercises already in the session. */
		exclude: string[];
		onpick: (row: PickRow) => void;
	} = $props();

	let family = $state<FamilyId | null>(null);
	const recent = $derived(recentRows(input, exclude));
	const chips = $derived(familyChips(input));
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

<div class="pl" data-testid="past-picker">
	{#if recent.length}
		<Zone kicker label="Récents" icon="history">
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
</div>

<style>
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
