<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { EXERCISES } from '$lib/catalog';
	import { MUSCLE_LABEL } from '$lib/coach/zones';
	import { MUSCLES, type Muscle } from '$lib/domain';
	import { Button, Chip, Icon } from '$lib/ui';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import { getTodayStore } from '$lib/today';
	import { filterLibrary, modeText, plural } from '$lib/progress';
	import { asRoute } from '$lib/settings/nav';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const store = getTodayStore();
	onMount(() => store.attach());

	let query = $state('');
	let feasibleOnly = $state(true);
	let muscles = $state<Muscle[]>([]);

	const list = $derived(
		filterLibrary(EXERCISES, store.equipment, {
			query,
			feasibleOnly,
			muscles: new Set(muscles)
		})
	);

	function toggle(m: Muscle) {
		muscles = muscles.includes(m) ? muscles.filter((x) => x !== m) : [...muscles, m];
	}

	function lower(t: string): string {
		return t.charAt(0).toLowerCase() + t.slice(1);
	}

	function clearFilters() {
		query = '';
		muscles = [];
		feasibleOnly = false;
	}

	function open(id: string) {
		void goto(resolve(asRoute(`/exercice?id=${encodeURIComponent(id)}`)));
	}
</script>

<svelte:head><title>Helio — bibliothèque</title></svelte:head>

<div class="l11" data-testid="bibliotheque">
	<TopBar title="Bibliothèque" backHref="/plan" testid="title" />
	<div class="scroll">
		<div class="searchbox">
			<span class="search-ico"><Icon name="search" size={20} /></span>
			<input
				class="search"
				type="search"
				placeholder="Chercher un exercice"
				aria-label="Chercher un exercice"
				data-testid="search"
				bind:value={query}
			/>
		</div>
		<div class="pills" role="group" aria-label="Filtres" data-testid="filters">
			<span class="pill">
				<Chip
					text
					role="checkbox"
					selected={feasibleOnly}
					testid="filter-feasible"
					onclick={() => (feasibleOnly = !feasibleOnly)}
				>
					Faisable chez moi
				</Chip>
			</span>
			{#each MUSCLES as m (m)}
				<span class="pill">
					<Chip
						text
						role="checkbox"
						selected={muscles.includes(m)}
						testid={`filter-${m}`}
						onclick={() => toggle(m)}
					>
						{MUSCLE_LABEL[m]}
					</Chip>
				</span>
			{/each}
		</div>
		<p class="t-small dust count" data-testid="count">
			{list.length}&nbsp;{plural(list.length, 'exercice', 'exercices')}
		</p>
		{#if list.length === 0}
			<div class="empty" data-testid="library-empty">
				<span class="empty-ico"><Icon name="search" size={32} /></span>
				<p class="body">Aucun exercice ne correspond. Essaie un autre filtre.</p>
				<Button variant="ghost" testid="clear-filters" onclick={clearFilters}>
					Effacer les filtres
				</Button>
			</div>
		{:else}
			{#each list as x (x.id)}
				<button type="button" class="lib-row" data-testid="library-row" onclick={() => open(x.id)}>
					<span class="lib-ico"><Icon name={exerciseIcon(x)} size={24} /></span>
					<span class="lib-text">
						<span class="lib-title">{x.name}</span>
						<span class="lr-sub">{MUSCLE_LABEL[x.primary[0]]} · {lower(modeText(x))}</span>
					</span>
					<span class="lib-chev" aria-hidden="true"><Icon name="forward" size={20} /></span>
				</button>
			{/each}
		{/if}
	</div>
</div>

<style>
	.searchbox {
		position: relative;
		margin-top: var(--s-2);
	}
	.search-ico {
		position: absolute;
		left: var(--s-3);
		top: 50%;
		transform: translateY(-50%);
		display: grid;
		color: var(--dust);
		pointer-events: none;
	}
	.search {
		width: 100%;
		min-height: 48px;
		padding: 0 var(--s-3) 0 calc(var(--s-3) + 20px + var(--s-2));
		background: var(--slab);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		color: var(--bone);
		font: var(--t-body);
	}
	.search:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.pills {
		display: flex;
		gap: var(--s-2);
		overflow-x: auto;
		margin: var(--s-4) 0 var(--s-3);
		padding-bottom: var(--s-1);
	}
	.pill {
		flex: none;
		display: flex;
	}
	.pill :global(.chip) {
		height: var(--hit-min);
		white-space: nowrap;
	}
	.count {
		margin-bottom: var(--s-3);
	}
	.lib-row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: 64px;
		padding: var(--s-3) 0;
		border-bottom: 1px solid var(--line);
		color: var(--bone);
		text-align: left;
	}
	.lib-ico {
		flex: none;
		width: 40px;
		height: 40px;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-2);
		color: var(--dust);
	}
	.lib-text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.lib-title {
		font: var(--t-body);
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.lr-sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.lib-chev {
		flex: none;
		display: grid;
		color: var(--dust);
	}
	.lib-row:focus-visible {
		outline: 3px solid var(--bone);
		outline-offset: 2px;
	}
	.empty {
		display: grid;
		gap: var(--s-4);
		margin-top: var(--s-5);
		padding-top: var(--s-5);
		border-top: 1px solid var(--line);
	}
	.empty-ico {
		color: var(--dust);
	}
	.body {
		font: var(--t-body);
	}
</style>
