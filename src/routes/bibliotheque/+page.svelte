<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { EXERCISES } from '$lib/catalog';
	import { MUSCLE_LABEL } from '$lib/coach/zones';
	import { MUSCLES, type Muscle } from '$lib/domain';
	import { Button, Chip, ListRow } from '$lib/ui';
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
		<input
			class="search"
			type="search"
			placeholder="Chercher un exercice"
			aria-label="Chercher un exercice"
			data-testid="search"
			bind:value={query}
		/>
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
				<p class="body">Aucun exercice ne correspond. Essaie un autre filtre.</p>
				<Button variant="ghost" testid="clear-filters" onclick={clearFilters}>
					Effacer les filtres
				</Button>
			</div>
		{:else}
			{#each list as x (x.id)}
				<ListRow
					title={x.name}
					sub={`${MUSCLE_LABEL[x.primary[0]]} · ${lower(modeText(x))}`}
					testid="library-row"
					onclick={() => open(x.id)}
				/>
			{/each}
		{/if}
	</div>
</div>

<style>
	.search {
		width: 100%;
		min-height: 48px;
		padding: 0 var(--s-3);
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
		margin: var(--s-3) 0;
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
		margin-bottom: var(--s-2);
	}
	.empty {
		display: grid;
		gap: var(--s-4);
		margin-top: var(--s-5);
		padding-top: var(--s-5);
		border-top: 1px solid var(--line);
	}
	.body {
		font: var(--t-body);
	}
</style>
