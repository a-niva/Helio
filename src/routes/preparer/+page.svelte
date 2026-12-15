<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, Chip, ExerciseRow, Icon, STR, WhySheet, fmt } from '$lib/ui';
	import { getTodayStore, type TodayRow } from '$lib/today';
	import { asRoute } from '$lib/settings/nav';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const PRESETS = [20, 30, 45, 60];
	const MIN = 15;
	const MAX = 90;
	const STEP = 5;

	const store = getTodayStore();
	onMount(() => store.attach());

	const view = $derived(store.view);
	const minutes = $derived(store.availableMin ?? store.profile?.sessionMinutes ?? 30);
	const rows = $derived(view?.rows ?? []);

	let whyRow = $state<TodayRow | null>(null);
	let whyOpen = $state(false);
	const whySuggestion = $derived(
		view?.suggestions.find((s) => s.id === whyRow?.suggestionId) ?? null
	);

	$effect(() => {
		if (store.ready && !store.profile)
			void goto(resolve(asRoute('/onboarding')), { replaceState: true });
	});

	function vibrate() {
		if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function')
			navigator.vibrate(8);
	}

	function setMinutes(v: number) {
		if (v === minutes) return;
		store.availableMin = v;
		vibrate();
	}

	// Reordering: pointer drag on the handle, plus up / down buttons for keyboard and assistive tech.
	let listEl: HTMLElement | undefined = $state();
	let dragId = $state<string | null>(null);
	let dragOrder = $state<string[] | null>(null);

	const shown = $derived.by(() => {
		if (!dragOrder) return rows;
		const byId = new Map(rows.map((r) => [r.blockId, r]));
		return dragOrder.flatMap((id) => byId.get(id) ?? []);
	});

	function down(e: PointerEvent, id: string) {
		if (!listEl) return;
		dragId = id;
		dragOrder = rows.map((r) => r.blockId);
		listEl.setPointerCapture(e.pointerId);
		e.preventDefault();
	}

	function move(e: PointerEvent) {
		if (!dragId || !dragOrder || !listEl) return;
		const items = [...listEl.querySelectorAll<HTMLElement>('[data-block]')];
		const target = items.findIndex((el) => {
			const r = el.getBoundingClientRect();
			return e.clientY >= r.top && e.clientY < r.bottom;
		});
		if (target < 0) return;
		const from = dragOrder.indexOf(dragId);
		if (from === target) return;
		const next = [...dragOrder];
		next.splice(from, 1);
		next.splice(target, 0, dragId);
		dragOrder = next;
	}

	function up() {
		if (dragOrder) store.reorder(dragOrder);
		dragId = null;
		dragOrder = null;
	}

	function shift(id: string, delta: -1 | 1) {
		const order = rows.map((r) => r.blockId);
		const i = order.indexOf(id);
		const j = i + delta;
		if (i < 0 || j < 0 || j >= order.length) return;
		[order[i], order[j]] = [order[j], order[i]];
		store.reorder(order);
	}

	function handleKey(e: KeyboardEvent, id: string) {
		if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			e.preventDefault();
			shift(id, e.key === 'ArrowUp' ? -1 : 1);
		}
	}

	async function start() {
		if (await store.start()) await goto(resolve('/seance'));
	}

	const kept = $derived(rows.filter((r) => !r.removed).length);
</script>

<svelte:head><title>Helio — préparer</title></svelte:head>

<div class="l11 prep" data-testid="preparer">
	<TopBar title="Préparer" backHref="/aujourdhui" testid="prep-title" />
	<main class="scroll">
		{#if view}
			<div class="head">
				<span class="group-label">Temps disponible</span>
				<span class="big" data-testid="minutes">{minutes}<small class="dust"> min</small></span>
			</div>
			<div class="chips" role="radiogroup" aria-label="Temps disponible">
				{#each PRESETS as p (p)}
					<Chip text selected={minutes === p} testid={`min-${p}`} onclick={() => setMinutes(p)}>
						{p}
					</Chip>
				{/each}
			</div>
			<input
				class="range"
				type="range"
				min={MIN}
				max={MAX}
				step={STEP}
				value={minutes}
				aria-label={`${minutes} minutes, de ${MIN} à ${MAX}`}
				data-testid="minutes-range"
				oninput={(e) => setMinutes(Number(e.currentTarget.value))}
			/>
			<div class="est" data-testid="estimated">
				Durée estimée&nbsp;: ~{view.plan.estimatedMin}&nbsp;min · {kept}
				exercice{kept > 1 ? 's' : ''}
			</div>

			<div class="group-label head2">Ordre · glisser pour changer</div>
			<div
				class="list"
				bind:this={listEl}
				role="list"
				onpointermove={move}
				onpointerup={up}
				onpointercancel={up}
				data-testid="prep-list"
			>
				{#each shown as r, i (r.blockId)}
					<div
						class="item"
						class:gone={r.removed}
						class:dragging={dragId === r.blockId}
						role="listitem"
						data-block={r.blockId}
						data-testid="prep-item"
					>
						<div class="line">
							{#if r.removed}
								<span class="handle" aria-hidden="true"></span>
								<div class="gonetext">
									<b class="strike">{r.name}</b>
									<div class="sub" data-testid="removed-note">
										{fmt(STR['L-28'].text, { min: minutes })}
									</div>
								</div>
								<button
									type="button"
									class="restore"
									data-testid="restore"
									onclick={() => store.restore(r.blockId)}
								>
									{STR['L-28'].action}
								</button>
							{:else}
								<button
									type="button"
									class="handle"
									aria-label={`Déplacer ${r.name}`}
									data-testid="handle"
									onpointerdown={(e) => down(e, r.blockId)}
									onkeydown={(e) => handleKey(e, r.blockId)}
								>
									<Icon name="more" size={20} />
								</button>
								<div class="rowwrap">
									<ExerciseRow
										name={r.name}
										scheme={r.scheme}
										value={r.value}
										muscle={r.muscle}
										muscleIndex={r.muscleIndex}
										coach={r.coach}
										onwhy={() => {
											whyRow = r;
											whyOpen = true;
										}}
									/>
								</div>
							{/if}
						</div>
						{#if !r.removed}
							<div class="acts">
								<button
									type="button"
									class="act"
									disabled={i === 0}
									aria-label={`Monter ${r.name}`}
									data-testid="up"
									onclick={() => shift(r.blockId, -1)}
								>
									Monter
								</button>
								<button
									type="button"
									class="act"
									disabled={i === shown.length - 1}
									aria-label={`Descendre ${r.name}`}
									data-testid="down"
									onclick={() => shift(r.blockId, 1)}
								>
									Descendre
								</button>
								<button
									type="button"
									class="act"
									aria-label={`Retirer ${r.name}`}
									data-testid="remove"
									onclick={() => store.remove(r.blockId)}
								>
									Retirer
								</button>
							</div>
						{/if}
					</div>
				{/each}
			</div>

			<div class="group-label head2">Vérifications</div>
			<div data-testid="checks">
				{#each view.checks as c, i (i)}
					<div class="check" class:ok={c.kind === 'ok'} class:caution={c.kind === 'caution'}>
						<Icon name={c.kind === 'ok' ? 'check' : 'alert'} size={20} />
						<span class="ctext">{c.text}</span>
					</div>
				{/each}
			</div>

			<div class="links">
				<button
					type="button"
					class="link"
					data-testid="regenerate"
					onclick={() => store.resetEdits()}
				>
					Régénérer
				</button>
				<button type="button" class="link" disabled data-testid="free-session">
					Séance libre <span class="soon">bientôt</span>
				</button>
			</div>
		{/if}
	</main>
	<div class="dock">
		<Button variant="primary" size="xl" testid="start" onclick={start}>Démarrer</Button>
	</div>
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
</div>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		margin-top: var(--s-3);
	}
	.big {
		font: var(--t-h1);
		font-variant-numeric: tabular-nums;
	}
	.big small {
		font: var(--t-data);
	}
	.chips {
		display: flex;
		gap: var(--s-2);
		margin-top: var(--s-3);
	}
	.range {
		appearance: none;
		-webkit-appearance: none;
		display: block;
		width: 100%;
		height: 44px;
		margin: var(--s-3) 0 0;
		background: transparent;
		touch-action: pan-y;
	}
	.range::-webkit-slider-runnable-track {
		height: 12px;
		background: var(--slab-2);
		border-radius: var(--r-1);
	}
	.range::-moz-range-track {
		height: 12px;
		background: var(--slab-2);
		border-radius: var(--r-1);
	}
	.range::-webkit-slider-thumb {
		appearance: none;
		-webkit-appearance: none;
		width: 32px;
		height: 44px;
		margin-top: -16px;
		background: var(--bone);
		border: 0;
		border-radius: var(--r-1);
	}
	.range::-moz-range-thumb {
		width: 32px;
		height: 44px;
		background: var(--bone);
		border: 0;
		border-radius: var(--r-1);
	}
	.range:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.est {
		margin-top: var(--s-2);
		font: var(--t-small);
		color: var(--dust);
	}
	.head2 {
		margin-top: var(--s-5);
	}
	.list {
		touch-action: pan-y;
	}
	.item {
		border-bottom: 1px solid var(--line);
	}
	.item.dragging {
		background: var(--slab-2);
	}
	.line {
		display: flex;
		align-items: center;
	}
	.handle {
		flex: none;
		width: 48px;
		height: 48px;
		display: grid;
		place-items: center;
		color: var(--dust);
		touch-action: none;
		cursor: grab;
	}
	.rowwrap {
		flex: 1;
		min-width: 0;
	}
	.rowwrap :global(.row) {
		border-bottom: 0;
	}
	.gonetext {
		flex: 1;
		min-width: 0;
		padding: var(--s-2) 0;
	}
	.strike {
		text-decoration: line-through;
		opacity: 0.6;
		font-weight: 600;
	}
	.restore {
		flex: none;
		min-height: 44px;
		padding: 0 var(--s-3);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		font: 600 16px var(--f-txt);
	}
	.acts {
		display: flex;
		gap: var(--s-2);
		padding: 0 0 var(--s-1) 48px;
	}
	.act {
		min-height: 44px;
		padding: 0 var(--s-3);
		font: 600 13px var(--f-txt);
		color: var(--dust);
	}
	.act:disabled {
		opacity: 0.35;
	}
	.check {
		align-items: center;
	}
	.check.caution {
		color: var(--caution);
	}
	.ctext {
		color: var(--bone);
	}
	.links {
		display: flex;
		gap: var(--s-4);
		margin-top: var(--s-3);
	}
	.link {
		min-height: 44px;
		font: 600 15px var(--f-txt);
		color: var(--dust);
	}
	.link:disabled {
		opacity: 0.5;
	}
	.soon {
		font: 600 13px var(--f-txt);
	}
</style>
