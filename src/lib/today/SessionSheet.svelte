<!--
  « La séance » sheet (lot C1): what Préparer used to be, opened from Aujourd’hui.
  One control per job: duration chips, an order mode (↑ ↓ ×), « Remettre », « Proposer une autre séance »,
  and the dock with the one yellow « Démarrer ». The logic stays in the today store (availableMin,
  reorder, remove, restore, resetEdits, start): this file is only the surface.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { pulseWith } from '$lib/device/haptics';
	import {
		Button,
		Chip,
		CoachBadge,
		Icon,
		ListRow,
		Sheet,
		STR,
		WhySheet,
		Zone,
		fmt
	} from '$lib/ui';
	import { coachDelta } from '../../routes/seance/seance-view';
	import { shiftOrder } from './reorder';
	import type { TodayStore } from './store.svelte';
	import type { TodayRow } from './today';

	let { open = $bindable(false), store }: { open?: boolean; store: TodayStore } = $props();

	const PRESETS = [20, 30, 45, 60];

	const view = $derived(store.view);
	const minutes = $derived(store.availableMin ?? store.profile?.sessionMinutes ?? 30);
	const rows = $derived(view?.rows ?? []);
	const kept = $derived(rows.filter((r) => !r.removed));
	const gone = $derived(rows.filter((r) => r.removed));
	const count = $derived(kept.length);

	let editing = $state(false);
	let whyRow = $state<TodayRow | null>(null);
	let whyOpen = $state(false);
	const whySuggestion = $derived(
		view?.suggestions.find((s) => s.id === whyRow?.suggestionId) ?? null
	);

	$effect(() => {
		if (!open) editing = false;
	});

	function setMinutes(v: number) {
		if (v === minutes) return;
		store.availableMin = v;
		pulseWith(store.settings.feedback.haptics, 'slider');
	}

	function shift(id: string, delta: -1 | 1) {
		const next = shiftOrder(
			rows.map((r) => r.blockId),
			new Set(gone.map((r) => r.blockId)),
			id,
			delta
		);
		if (next) store.reorder(next);
	}

	function openWhy(r: TodayRow) {
		whyRow = r;
		whyOpen = true;
	}

	function delta(r: TodayRow): string | null {
		const s = view?.suggestions.find((x) => x.id === r.suggestionId);
		return coachDelta(s, store.equipment);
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

			<div class="ss-scroll">
				<button
					type="button"
					class="ss-text"
					data-testid="edit-order"
					aria-pressed={editing}
					onclick={() => (editing = !editing)}
				>
					{editing ? 'Terminé' : 'Modifier l’ordre'}
				</button>
				<div role="list" data-testid="prep-list">
					{#each kept as r, i (r.blockId)}
						<div role="listitem" data-testid="prep-item">
							<ListRow title={r.name} sub={r.scheme} testid="sheet-row">
								{#snippet trailing()}
									{#if editing}
										<span class="ss-acts">
											<button
												type="button"
												class="ss-act"
												style:visibility={i === 0 ? 'hidden' : 'visible'}
												aria-label={`Monter ${r.name}`}
												data-testid="up"
												onclick={() => shift(r.blockId, -1)}
											>
												<span class="ss-flip"><Icon name="down" size={20} /></span>
											</button>
											<button
												type="button"
												class="ss-act"
												style:visibility={i === kept.length - 1 ? 'hidden' : 'visible'}
												aria-label={`Descendre ${r.name}`}
												data-testid="down"
												onclick={() => shift(r.blockId, 1)}
											>
												<Icon name="down" size={20} />
											</button>
											<button
												type="button"
												class="ss-act"
												aria-label={`Retirer ${r.name}`}
												data-testid="remove"
												onclick={() => store.remove(r.blockId)}
											>
												<Icon name="close" size={20} />
											</button>
										</span>
									{:else}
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
							</ListRow>
						</div>
					{/each}
				</div>

				{#if gone.length}
					<Zone label="Retirés" testid="removed-zone">
						{#each gone as r (r.blockId)}
							<ListRow
								title={r.name}
								sub={fmt(STR['L-28'].text, { min: minutes })}
								testid="removed-row"
							>
								{#snippet trailing()}
									<button
										type="button"
										class="ss-restore"
										data-testid="restore"
										aria-label={`${STR['L-28'].action} ${r.name}`}
										onclick={() => store.restore(r.blockId)}
									>
										{STR['L-28'].action}
									</button>
								{/snippet}
							</ListRow>
						{/each}
					</Zone>
				{/if}

				<button
					type="button"
					class="ss-text"
					data-testid="regenerate"
					onclick={() => store.resetEdits()}
				>
					Proposer une autre séance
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
	fallback="Valeur reprise de ta dernière séance."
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
	.ss-text {
		display: block;
		min-height: var(--hit-min);
		padding: 0;
		font: 600 15px var(--f-txt);
		color: var(--bone);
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
	.ss-val + :global(.cbadge) {
		margin-left: var(--s-2);
	}
	.ss-acts {
		display: flex;
		gap: var(--s-1);
	}
	.ss-act {
		width: var(--hit-min);
		height: var(--hit-min);
		display: grid;
		place-items: center;
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		color: var(--bone);
	}
	.ss-flip {
		display: grid;
		transform: rotate(180deg);
	}
	.ss-restore {
		min-height: var(--hit-min);
		padding: 0 var(--s-3);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		font: 600 16px var(--f-txt);
		color: var(--bone);
	}
	.ss-dock {
		flex: none;
		padding-top: var(--s-3);
		border-top: 1px solid var(--line);
	}
</style>
