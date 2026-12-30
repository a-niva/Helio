<!--
  « La séance » sheet (lot C1): what Préparer used to be, opened from Aujourd’hui.
  One control per job: duration chips, an order mode (↑ ↓ ×), « Remettre », « Proposer une autre séance »,
  and the dock with the one yellow « Démarrer ». The logic stays in the today store (availableMin,
  reorder, remove, restore, resetEdits, start): this file is only the surface.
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
	import { exerciseById } from '$lib/catalog';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import { coachDelta } from '../../routes/seance/seance-view';
	import { shiftOrder } from './reorder';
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

	function swapRow(r: TodayRow) {
		store.swapNext(r.blockId);
		const after = store.view?.rows.find((x) => x.blockId === r.blockId)?.name;
		const changed = !!after && after !== r.name;
		live = changed ? `Remplacé par ${after}` : 'Pas d’autre exercice à proposer';
		pulseWith(store.settings.feedback.haptics, changed ? 'validate' : 'refused');
	}

	const view = $derived(store.view);
	const minutes = $derived(store.availableMin ?? store.profile?.sessionMinutes ?? 30);
	const rows = $derived(view?.rows ?? []);
	const kept = $derived(rows.filter((r) => !r.removed));
	const gone = $derived(rows.filter((r) => r.removed));
	const count = $derived(kept.length);
	const cautions = $derived(view?.checks.filter((c) => c.kind === 'caution') ?? []);

	let editing = $state(false);
	let whyRow = $state<TodayRow | null>(null);
	let whyOpen = $state(false);
	const whySuggestion = $derived(
		view?.suggestions.find((s) => s.id === whyRow?.suggestionId) ?? null
	);

	$effect(() => {
		if (open) return;
		editing = false;
		painOpen = false;
		zones = [];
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

	// --- Swipe (left: change, right: remove) and drag handle (reorder) ---
	const SWIPE_RATIO = 0.35;
	const FLING_PX_MS = 0.6;
	let swipe = $state<{ id: string; dx: number } | null>(null);
	let swiped = false;
	let live = $state('');
	let sw: {
		id: string;
		pid: number;
		x: number;
		y: number;
		t: number;
		w: number;
		locked: boolean;
	} | null = null;

	function swDown(e: PointerEvent, id: string) {
		if (editing || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
		const el = e.currentTarget as HTMLElement;
		sw = {
			id,
			pid: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			t: e.timeStamp,
			w: el.offsetWidth || 1,
			locked: false
		};
	}
	function swMove(e: PointerEvent) {
		if (!sw || e.pointerId !== sw.pid) return;
		const dx = e.clientX - sw.x;
		const dy = e.clientY - sw.y;
		if (!sw.locked) {
			if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
			if (Math.abs(dy) >= Math.abs(dx)) {
				sw = null;
				return;
			}
			sw.locked = true;
			(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
		}
		swipe = { id: sw.id, dx };
	}
	function swUp(e: PointerEvent) {
		const s = sw;
		sw = null;
		if (!s || e.pointerId !== s.pid || !s.locked) return;
		swiped = true;
		setTimeout(() => (swiped = false), 0);
		const dx = e.clientX - s.x;
		const v = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
		const far = Math.abs(dx) >= s.w * SWIPE_RATIO || (Math.abs(dx) > 40 && v > FLING_PX_MS);
		swipe = null;
		if (e.type === 'pointercancel' || !far) return;
		const haptics = store.settings.feedback.haptics;
		if (dx < 0) {
			const before = rows.find((r) => r.blockId === s.id)?.name;
			store.swapNext(s.id);
			const after = store.view?.rows.find((r) => r.blockId === s.id)?.name;
			if (after && after !== before) {
				live = `Remplacé par ${after}`;
				pulseWith(haptics, 'validate');
			} else {
				live = 'Pas d’autre exercice à proposer';
				pulseWith(haptics, 'refused');
			}
		} else {
			const name = rows.find((r) => r.blockId === s.id)?.name ?? '';
			store.remove(s.id);
			live = `${name} retiré`;
			pulseWith(haptics, 'tap');
		}
	}
	function swClick(e: MouseEvent) {
		if (swiped) {
			e.stopPropagation();
			e.preventDefault();
		}
	}

	let itemEls = $state<Record<string, HTMLElement | undefined>>({});
	let drag = $state<{ id: string; dy: number; from: number; to: number; h: number } | null>(null);
	let dragStart: { y: number; mids: number[]; pid: number } | null = null;

	function dragDown(e: PointerEvent, id: string) {
		if (editing || e.button > 0) return;
		const els = kept.map((r) => itemEls[r.blockId]);
		if (els.some((x) => !x)) return;
		const rects = els.map((x) => (x as HTMLElement).getBoundingClientRect());
		const from = kept.findIndex((r) => r.blockId === id);
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
		dragStart = { y: e.clientY, mids: rects.map((r) => r.top + r.height / 2), pid: e.pointerId };
		drag = { id, dy: 0, from, to: from, h: rects[from].height };
		pulseWith(store.settings.feedback.haptics, 'tap');
	}
	function dragMove(e: PointerEvent) {
		if (!drag || !dragStart || e.pointerId !== dragStart.pid) return;
		const dy = e.clientY - dragStart.y;
		const center = dragStart.mids[drag.from] + dy;
		let to = drag.from;
		dragStart.mids.forEach((m, i) => {
			if (i < drag!.from && center < m) to = Math.min(to, i);
			if (i > drag!.from && center > m) to = Math.max(to, i);
		});
		if (to !== drag.to) pulseWith(store.settings.feedback.haptics, 'slider');
		drag = { ...drag, dy, to };
	}
	function dragUp(e: PointerEvent) {
		const d = drag;
		drag = null;
		dragStart = null;
		if (!d || d.from === d.to || e.type === 'pointercancel') return;
		const ids = kept.map((r) => r.blockId);
		const [moved] = ids.splice(d.from, 1);
		ids.splice(d.to, 0, moved);
		const keptSet = new Set(ids);
		let k = 0;
		store.reorder(rows.map((r) => r.blockId).map((id) => (keptSet.has(id) ? ids[k++] : id)));
		const name = rows.find((r) => r.blockId === d.id)?.name ?? '';
		live = `${name} déplacé en position ${d.to + 1}`;
	}
	function dragShift(i: number): number {
		if (!drag) return 0;
		if (i === drag.from) return drag.dy;
		if (drag.from < drag.to && i > drag.from && i <= drag.to) return -drag.h;
		if (drag.from > drag.to && i < drag.from && i >= drag.to) return drag.h;
		return 0;
	}

	function openWhy(r: TodayRow) {
		whyRow = r;
		whyOpen = true;
	}

	function rowIcon(r: TodayRow) {
		const ex = exerciseById(r.exerciseId);
		return ex ? exerciseIcon(ex) : 'dumbbell';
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
				<TextAction
					label={editing ? 'Terminé' : 'Modifier la liste'}
					testid="edit-order"
					onclick={() => (editing = !editing)}
				/>
				<div role="list" data-testid="prep-list">
					{#each kept as r, i (r.blockId)}
						{@const dx = swipe?.id === r.blockId ? swipe.dx : 0}
						<div
							role="listitem"
							data-testid="prep-item"
							class="sw"
							class:sw-dragging={drag?.id === r.blockId}
							class:sw-moving={!!drag}
							style:transform={`translateY(${dragShift(i)}px)`}
							bind:this={itemEls[r.blockId]}
						>
							<div class="sw-bg sw-remove" class:sw-on={dx > 0} aria-hidden="true">
								<Icon name="delete" size={24} /><span>Retirer</span>
							</div>
							<div class="sw-bg sw-swap" class:sw-on={dx < 0} aria-hidden="true">
								<span>Changer</span><Icon name="swap" size={24} />
							</div>
							<div class="sw-line" class:sw-editing={editing}>
								<!-- svelte-ignore a11y_no_static_element_interactions -->
								<div
									class="sw-row"
									class:sw-live={swipe?.id === r.blockId}
									style:transform={dx ? `translateX(${dx}px)` : undefined}
									onpointerdown={(e) => swDown(e, r.blockId)}
									onpointermove={swMove}
									onpointerup={swUp}
									onpointercancel={swUp}
									onclickcapture={swClick}
								>
									<ListRow icon={rowIcon(r)} title={r.name} sub={r.scheme} wrap testid="sheet-row">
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
														aria-label={`Changer ${r.name}`}
														data-testid="swap"
														onclick={() => swapRow(r)}
													>
														<Icon name="swap" size={20} />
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
								{#if !editing}
									<button
										type="button"
										class="sw-grip"
										aria-label={`Déplacer ${r.name} (glisser)`}
										data-testid="drag-handle"
										onpointerdown={(e) => dragDown(e, r.blockId)}
										onpointermove={dragMove}
										onpointerup={dragUp}
										onpointercancel={dragUp}
									>
										<Icon name="list" size={20} />
									</button>
								{/if}
							</div>
						</div>
					{/each}
				</div>
				<p class="ss-hint" data-testid="swipe-hint">
					Glisse à gauche pour changer, à droite pour retirer. Fais glisser ≡ pour déplacer.
				</p>
				<p class="ss-live" role="status" aria-live="polite" data-testid="sheet-live">{live}</p>

				{#if gone.length}
					<Zone kicker label="Retirés" icon="delete" testid="removed-zone">
						{#each gone as r (r.blockId)}
							<ListRow
								title={r.name}
								sub={fmt(STR['L-28'].text, { min: minutes })}
								wrap
								testid="removed-row"
							>
								{#snippet trailing()}
									<TextAction
										label={STR['L-28'].action}
										align="end"
										testid="restore"
										onclick={() => store.restore(r.blockId)}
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
	.ss-hint {
		margin: var(--s-2) 0;
		font: var(--t-small);
		color: var(--dust);
	}
	.ss-live {
		margin: 0;
		min-height: 1.4em;
		font: var(--t-small);
		color: var(--dust);
	}
	.sw {
		position: relative;
		overflow: hidden;
		background: var(--slab);
	}
	.sw-moving:not(.sw-dragging) {
		transition: transform var(--dur-2, 150ms) ease;
	}
	.sw-dragging {
		z-index: 2;
		background: var(--slab-2);
		box-shadow: 0 0 0 2px var(--bone);
	}
	.sw-bg {
		position: absolute;
		inset: 0;
		display: none;
		align-items: center;
		gap: var(--s-2);
		padding: 0 var(--s-4);
		font: 700 15px/1 var(--f-txt);
		text-transform: uppercase;
	}
	.sw-bg.sw-on {
		display: flex;
	}
	.sw-remove {
		justify-content: flex-start;
		background: color-mix(in srgb, var(--pr) 22%, var(--slab));
		color: var(--pr-text);
	}
	.sw-swap {
		justify-content: flex-end;
		background: color-mix(in srgb, var(--coach) 22%, var(--slab));
		color: var(--coach);
	}
	.sw-line {
		position: relative;
		display: flex;
		align-items: center;
		background: var(--slab);
	}
	/* Four controls leave no room for the name at 360 px: they go on their own line. */
	.sw-editing :global(.lr) {
		flex-wrap: wrap;
	}
	.sw-editing :global(.lr-trail) {
		flex-basis: 100%;
		justify-content: flex-end;
	}
	.sw-row {
		flex: 1;
		min-width: 0;
		touch-action: pan-y;
		background: var(--slab);
		transition: transform 180ms ease;
	}
	.sw-row.sw-live {
		transition: none;
	}
	.sw-grip {
		flex: none;
		width: var(--hit-min);
		height: var(--hit-min);
		display: grid;
		place-items: center;
		color: var(--dust);
		touch-action: none;
		cursor: grab;
	}
	@media (prefers-reduced-motion: reduce) {
		.sw-row,
		.sw-moving:not(.sw-dragging) {
			transition: none;
		}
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
