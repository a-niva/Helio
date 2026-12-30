<!--
  The one exercise list editor. Gestures, each with a button equivalent:
  drag the handle to reorder (arrow keys, « Monter » / « Descendre »), tap a row to edit its sets,
  swipe left to remove (« Retirer », with « Annuler »), « Remplacer » and « + Exercice ».
  It holds no list of its own: the caller applies every change and passes the items back.
-->
<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { achievableLoads, exerciseById } from '$lib/catalog';
	import { pulseWith } from '$lib/device/haptics';
	import type { Equipment } from '$lib/domain';
	import { bandLabel, formatLoad } from '$lib/session/format';
	import { pulseStepper } from '$lib/settings/feedback';
	import MiniStepper from '$lib/settings/MiniStepper.svelte';
	import { Chip, Icon, TextAction } from '$lib/ui';
	import LoadStepper from '../../routes/seance/LoadStepper.svelte';
	import { append } from '$lib/db';
	import LoadBuilderSheet from '$lib/loading-bar/LoadBuilderSheet.svelte';
	import {
		MAX_SETS,
		addSet,
		dragTarget,
		isUniform,
		patchRest,
		setCount,
		moveId,
		patchSet,
		removeSet,
		schemeText,
		shiftId,
		swipeRemoves,
		type EditorItem,
		type EditorSet
	} from './ops';

	interface TestIds {
		list: string;
		item: string;
		row: string;
		set: string;
		addSet: string;
		removeSet: string;
		removeItem: string;
		add: string;
		live: string;
	}

	let {
		items,
		equipment,
		openId = $bindable(null),
		live = $bindable(''),
		haptics = true,
		testids = {},
		trailing,
		onreorder,
		onremove,
		onsets,
		onreplace,
		onadd,
		onequipment = (e) => void append({ type: 'EquipmentChanged', payload: { equipment: e } })
	}: {
		items: EditorItem[];
		equipment: Equipment;
		/** The unfolded row. */
		openId?: string | null;
		/** Announced to screen readers and shown under the list. */
		live?: string;
		haptics?: boolean;
		testids?: Partial<TestIds>;
		/** Right of a folded row (value, coach badge). */
		trailing?: Snippet<[EditorItem]>;
		onreorder: (ids: string[]) => void;
		/** Return how to undo it to get « Annuler ». */
		onremove: (id: string) => void | (() => void);
		onsets: (id: string, sets: EditorSet[]) => void;
		onreplace?: (id: string) => void;
		onadd?: () => void;
		/** Bare bar weight changed while loading; by default written to the journal. */
		onequipment?: (equipment: Equipment) => void;
	} = $props();

	const tid = $derived<TestIds>({
		list: 'prep-list',
		item: 'prep-item',
		row: 'sheet-row',
		set: 'edit-set',
		addSet: 'add-set',
		removeSet: 'remove-set',
		removeItem: 'remove',
		add: 'add-exercise',
		live: 'sheet-live',
		...testids
	});
	const ids = $derived(items.map((i) => i.id));
	const locked = (item: EditorItem) => item.locked ?? 0;

	const SEP = ' · ';
	const bandsOf = (item: EditorItem) => {
		const ex = exerciseById(item.exerciseId);
		return ex?.loadKind === 'band' ? achievableLoads(equipment, ex) : [];
	};

	function toggle(id: string) {
		openId = openId === id ? null : id;
	}

	// The unfolded panel may open below the fold; the row's header must stay on screen.
	function reveal(panel: HTMLElement) {
		const item = panel.parentElement as HTMLElement;
		item.scrollIntoView({ block: 'nearest' });
		const scroller = scrollerOf(item);
		if (scroller && item.getBoundingClientRect().top < scroller.getBoundingClientRect().top)
			item.scrollIntoView({ block: 'start' });
	}

	function move(item: EditorItem, order: string[] | null) {
		if (!order) return;
		onreorder(order);
		live = `${item.name} déplacé en position ${order.indexOf(item.id) + 1}`;
		pulseWith(haptics, 'tap');
	}

	// --- Remove, with « Annuler » ---
	const UNDO_MS = 5000;
	let undo = $state.raw<{ name: string; run: () => void } | null>(null);
	$effect(() => {
		if (!undo) return;
		const timer = setTimeout(() => (undo = null), UNDO_MS);
		return () => clearTimeout(timer);
	});

	function remove(item: EditorItem) {
		if (locked(item)) return;
		if (openId === item.id) openId = null;
		const run = onremove(item.id);
		undo = run ? { name: item.name, run } : null;
		live = `${item.name} retiré`;
		pulseWith(haptics, 'tap');
	}

	function cancelRemove() {
		undo?.run();
		live = `${undo?.name} remis`;
		undo = null;
		pulseWith(haptics, 'cancel');
	}

	// --- Swipe left to remove ---
	let swipe = $state<{ id: string; dx: number } | null>(null);
	let swiped = false;
	let sw: {
		id: string;
		pid: number;
		x: number;
		y: number;
		t: number;
		w: number;
		horizontal: boolean;
	} | null = null;

	function swDown(e: PointerEvent, item: EditorItem) {
		if (drag || locked(item) || (e.pointerType === 'mouse' && e.button !== 0)) return;
		const el = e.currentTarget as HTMLElement;
		sw = {
			id: item.id,
			pid: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			t: e.timeStamp,
			w: el.offsetWidth || 1,
			horizontal: false
		};
	}
	function swMove(e: PointerEvent) {
		if (!sw || e.pointerId !== sw.pid) return;
		const dx = e.clientX - sw.x;
		const dy = e.clientY - sw.y;
		if (!sw.horizontal) {
			if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
			if (Math.abs(dy) >= Math.abs(dx)) {
				sw = null;
				return;
			}
			sw.horizontal = true;
			(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
		}
		swipe = { id: sw.id, dx: Math.min(0, dx) };
	}
	function swUp(e: PointerEvent) {
		const s = sw;
		sw = null;
		if (!s || e.pointerId !== s.pid || !s.horizontal) return;
		swiped = true;
		setTimeout(() => (swiped = false), 0);
		swipe = null;
		if (e.type === 'pointercancel' || !swipeRemoves(e.clientX - s.x, s.w, e.timeStamp - s.t))
			return;
		const item = items.find((i) => i.id === s.id);
		if (item) remove(item);
	}
	function swClick(e: MouseEvent) {
		if (swiped) {
			e.stopPropagation();
			e.preventDefault();
		}
	}

	/** Rows the user asked to edit set by set. */
	let bySet = $state<Record<string, boolean>>({});
	type Patch = (patch: Partial<EditorSet>) => void;

	// --- Drag handle to reorder ---
	const EDGE_PX = 64;
	let itemEls = $state<Record<string, HTMLElement | undefined>>({});
	let drag = $state<{ id: string; dy: number; from: number; to: number; h: number } | null>(null);
	let start: {
		y: number;
		mids: number[];
		pid: number;
		scroller: HTMLElement | null;
		top: number;
	} | null = null;

	function scrollerOf(node: HTMLElement): HTMLElement | null {
		for (let el = node.parentElement; el; el = el.parentElement)
			if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
		return null;
	}

	async function dragDown(e: PointerEvent, id: string) {
		if (e.button > 0) return;
		e.preventDefault();
		const handle = e.currentTarget as HTMLElement;
		handle.setPointerCapture?.(e.pointerId);
		const { clientY, pointerId } = e;
		if (openId !== null) {
			// Rows of equal height are easier to aim at.
			openId = null;
			await tick();
		}
		const els = ids.map((x) => itemEls[x]);
		const from = ids.indexOf(id);
		if (from < 0 || els.some((x) => !x)) return;
		const rects = els.map((x) => (x as HTMLElement).getBoundingClientRect());
		const scroller = scrollerOf(handle);
		start = {
			y: clientY,
			mids: rects.map((r) => r.top + r.height / 2),
			pid: pointerId,
			scroller,
			top: scroller?.scrollTop ?? 0
		};
		drag = { id, dy: 0, from, to: from, h: rects[from].height };
		pulseWith(haptics, 'tap');
	}
	function dragMove(e: PointerEvent) {
		if (!drag || !start || e.pointerId !== start.pid) return;
		const s = start.scroller;
		if (s) {
			const box = s.getBoundingClientRect();
			if (e.clientY < box.top + EDGE_PX) s.scrollTop -= 12;
			else if (e.clientY > box.bottom - EDGE_PX) s.scrollTop += 12;
		}
		const dy = e.clientY - start.y + (s ? s.scrollTop - start.top : 0);
		const to = dragTarget(start.mids, drag.from, dy);
		if (to !== drag.to) pulseWith(haptics, 'slider');
		drag = { ...drag, dy, to };
	}
	function dragUp(e: PointerEvent) {
		const d = drag;
		drag = null;
		start = null;
		if (!d || e.type === 'pointercancel') return;
		const item = items[d.from];
		if (item) move(item, moveId(ids, d.id, d.to));
	}
	function dragShift(i: number): number {
		if (!drag) return 0;
		if (i === drag.from) return drag.dy;
		if (drag.from < drag.to && i > drag.from && i <= drag.to) return -drag.h;
		if (drag.from > drag.to && i < drag.from && i >= drag.to) return drag.h;
		return 0;
	}
	async function dragKey(e: KeyboardEvent, item: EditorItem) {
		const delta = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
		if (!delta) return;
		e.preventDefault();
		const handle = e.currentTarget as HTMLElement;
		move(item, shiftId(ids, item.id, delta));
		await tick();
		handle.focus();
	}
</script>

{#snippet controls(item: EditorItem, set: EditorSet, nth: string, patch: Patch, loading: boolean)}
	{@const ex = exerciseById(item.exerciseId)}
	{@const bands = bandsOf(item)}
	{#if set.holdS !== null}
		<MiniStepper
			label={`Durée${nth}`}
			value={set.holdS}
			min={5}
			max={600}
			step={5}
			unit="s"
			{haptics}
			onchange={(holdS) => patch({ holdS })}
		/>
	{:else}
		<MiniStepper
			label={`Reps${nth}`}
			value={set.reps ?? 0}
			min={1}
			max={99}
			step={1}
			unit="reps"
			{haptics}
			onchange={(reps) => patch({ reps })}
		/>
	{/if}
	{#if bands.length > 1}
		<div class="xe-bands" role="radiogroup" aria-label={`Élastique${nth}`}>
			{#each bands as band (band.kind === 'band' ? band.levelId : '')}
				{#if band.kind === 'band'}
					<Chip
						text
						selected={set.load.kind === 'band' && set.load.levelId === band.levelId}
						onclick={() => patch({ load: band })}
					>
						{bandLabel(equipment, band.levelId)}
					</Chip>
				{/if}
			{/each}
		</div>
	{:else}
		<div class="xe-load">
			<LoadStepper
				exercise={ex}
				{equipment}
				load={set.load}
				haptic={() => pulseStepper(haptics)}
				onchange={(load) => patch({ load })}
			/>
			{#if loading}
				<!-- one loading for the exercise: it applies to every set still to do -->
				<LoadBuilderSheet
					load={set.load}
					exercise={ex}
					{equipment}
					onload={(load) => onsets(item.id, patchRest(item.sets, { load }, locked(item)))}
					{onequipment}
				/>
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet sets(item: EditorItem)}
	{@const done = locked(item)}
	{@const offset = item.offset ?? 0}
	{@const together = !bySet[item.id] && done < item.sets.length && isUniform(item.sets, done)}
	{#if item.sets[0]?.load.kind === 'implement' && item.sets[0].load.count === 2}
		<p class="xe-note">Charge par haltère</p>
	{/if}
	{#each together ? item.sets.slice(0, done) : item.sets as set, k (k)}
		<div class="xe-set" role="group" aria-label={`Série ${k + 1 + offset}`} data-testid={tid.set}>
			<div class="xe-set-head">
				<span class="t-label">Série {k + 1 + offset}</span>
				{#if k < done}
					<span class="xe-done">
						<Icon name="done" size={18} />Faite ·
						{set.holdS !== null ? `${set.holdS}\u00a0s` : `${set.reps ?? 0}\u00a0reps`}
						{#if set.load.kind !== 'none'}· {formatLoad(set.load, equipment)}{/if}
					</span>
				{:else if item.sets.length > 1}
					<button
						type="button"
						class="xe-icon press-c"
						aria-label={`Retirer la série ${k + 1 + offset}`}
						data-testid={tid.removeSet}
						onclick={() => onsets(item.id, removeSet(item.sets, k, done))}
					>
						<Icon name="close" size={20} />
					</button>
				{/if}
			</div>
			{#if k >= done}
				{@render controls(
					item,
					set,
					`, série ${k + 1}`,
					(p) => onsets(item.id, patchSet(item.sets, k, p, done)),
					k === done
				)}
			{/if}
		</div>
	{/each}
	{#if together}
		<div class="xe-set" role="group" aria-label="Toutes les séries" data-testid={tid.set}>
			{#if !item.open}
				<MiniStepper
					label="Séries"
					value={item.sets.length - done}
					min={1}
					max={MAX_SETS - done}
					step={1}
					unit={item.sets.length - done > 1 ? 'séries' : 'série'}
					{haptics}
					onchange={(n) => onsets(item.id, setCount(item.sets, n, done))}
				/>
			{/if}
			{@render controls(
				item,
				item.sets[done],
				'',
				(p) => onsets(item.id, patchRest(item.sets, p, done)),
				true
			)}
		</div>
		{#if item.sets.length - done > 1}
			<TextAction label="Série par série" testid="by-set" onclick={() => (bySet[item.id] = true)} />
		{/if}
	{:else if !item.open && item.sets.length < MAX_SETS}
		<TextAction
			label="+ Série"
			testid={tid.addSet}
			onclick={() => onsets(item.id, addSet(item.sets))}
		/>
	{/if}
{/snippet}

<div class="xe">
	<div role="list" data-testid={tid.list}>
		{#each items as item, i (item.id)}
			{@const dx = swipe?.id === item.id ? swipe.dx : 0}
			{@const open = openId === item.id}
			<div
				role="listitem"
				data-testid={tid.item}
				class="xe-item"
				class:open
				class:dragging={drag?.id === item.id}
				class:moving={!!drag}
				style:transform={drag ? `translateY(${dragShift(i)}px)` : undefined}
				bind:this={itemEls[item.id]}
			>
				<div class="xe-swipe">
					{#if dx < 0}
						<div class="xe-bg" aria-hidden="true">
							<span>Retirer</span><Icon name="delete" size={24} />
						</div>
					{/if}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div
						class="xe-line"
						class:live={swipe?.id === item.id}
						style:transform={dx ? `translateX(${dx}px)` : undefined}
						onpointerdown={(e) => swDown(e, item)}
						onpointermove={swMove}
						onpointerup={swUp}
						onpointercancel={swUp}
						onclickcapture={swClick}
					>
						<div class="xe-body">
							<button
								type="button"
								class="xe-main"
								data-testid={tid.row}
								aria-expanded={open}
								onclick={() => toggle(item.id)}
							>
								<span class="xe-lead" aria-hidden="true" data-n={i + 1}></span>
								<span class="lr-title">{item.name}</span>
								<!-- a narrow line breaks at « · », never inside « 8–12 » -->
								<span class="lr-sub">
									{#each (item.sub ?? schemeText(item.sets)).split(' · ') as part, k (k)}
										{#if k}{SEP}{/if}<span class="xe-part">{part}</span>
									{/each}
								</span>
							</button>
							{#if trailing}<span class="xe-trail">{@render trailing(item)}</span>{/if}
						</div>
						<button
							type="button"
							class="xe-grip"
							aria-label={`Déplacer ${item.name} (glisser, ou flèches haut et bas)`}
							data-testid="drag-handle"
							onpointerdown={(e) => void dragDown(e, item.id)}
							onpointermove={dragMove}
							onpointerup={dragUp}
							onpointercancel={dragUp}
							onkeydown={(e) => void dragKey(e, item)}
						>
							<Icon name="drag" size={20} />
						</button>
					</div>
				</div>
				{#if open}
					<div class="xe-panel" data-testid="edit-panel" use:reveal>
						{@render sets(item)}
						{#if locked(item)}
							<p class="xe-note">Les séries faites restent telles quelles.</p>
						{/if}
						<div class="xe-actions">
							<button
								type="button"
								class="xe-icon xe-boxed press-c"
								style:visibility={i === 0 ? 'hidden' : 'visible'}
								aria-label={`Monter ${item.name}`}
								data-testid="up"
								onclick={() => move(item, shiftId(ids, item.id, -1))}
							>
								<span class="xe-flip"><Icon name="down" size={20} /></span>
							</button>
							<button
								type="button"
								class="xe-icon xe-boxed press-c"
								style:visibility={i === items.length - 1 ? 'hidden' : 'visible'}
								aria-label={`Descendre ${item.name}`}
								data-testid="down"
								onclick={() => move(item, shiftId(ids, item.id, 1))}
							>
								<Icon name="down" size={20} />
							</button>
							{#if !locked(item)}
								<span class="xe-spacer"></span>
								{#if onreplace}
									<TextAction
										label="Remplacer"
										ariaLabel={`Remplacer ${item.name}`}
										testid="swap"
										onclick={() => onreplace(item.id)}
									/>
								{/if}
								<TextAction
									label="Retirer"
									ariaLabel={`Retirer ${item.name}`}
									tone="danger"
									testid={tid.removeItem}
									onclick={() => remove(item)}
								/>
							{/if}
						</div>
					</div>
				{/if}
			</div>
		{/each}
	</div>

	{#if onadd}
		<button type="button" class="xe-add" data-testid={tid.add} onclick={onadd}>
			<Icon name="plus" size={20} />Exercice
		</button>
	{/if}
	<p class="xe-live" role="status" aria-live="polite" data-testid={tid.live}>{live}</p>

	{#if undo}
		<div class="xe-undo" data-testid="edit-undo-bar">
			<span>{undo.name} retiré</span>
			<button type="button" class="press-c" data-testid="edit-undo" onclick={cancelRemove}>
				Annuler
			</button>
		</div>
	{/if}
</div>

<style>
	.xe {
		min-width: 0;
	}
	.xe-item {
		position: relative;
		background: var(--floor);
	}
	.xe-item + .xe-item:not(.open)::before {
		content: '';
		position: absolute;
		top: 0;
		right: 0;
		left: var(--inset);
		z-index: 1;
		height: 1px;
		background: var(--line);
	}
	.xe-item.open + .xe-item::before {
		display: none;
	}
	/* R3: the row and its settings in one card */
	.xe-item.open {
		/* clear of the scroller's edge fade when brought into view */
		scroll-margin-top: var(--s-6);
		margin: var(--s-2) 0;
		padding: 0 var(--s-2) var(--s-2);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
		background: var(--floor);
	}
	:global([role='dialog']) .xe-item.open,
	:global([role='dialog']) .xe-item.open .xe-line {
		background: var(--floor);
	}
	.xe-item.moving:not(.dragging) {
		transition: transform var(--d-2) var(--e-out);
	}
	.xe-item.dragging {
		z-index: 2;
		background: var(--slab-2);
		box-shadow: 0 0 0 2px var(--bone);
	}
	.xe-swipe {
		position: relative;
		overflow: hidden;
	}
	.xe-bg {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: var(--s-2);
		padding: 0 var(--s-4);
		font: 700 15px/1 var(--f-txt);
		text-transform: uppercase;
		background: color-mix(in srgb, var(--pr) 22%, var(--floor));
		color: var(--pr-text);
	}
	/* The list sits on a sheet or a screen: rows take the colour behind them. */
	:global([role='dialog']) .xe-item,
	:global([role='dialog']) .xe-line {
		background: var(--slab);
	}
	:global([role='dialog']) .xe-item.dragging,
	:global([role='dialog']) .xe-item.dragging .xe-line,
	.xe-item.dragging .xe-line {
		background: var(--slab-2);
	}
	.xe-line {
		position: relative;
		display: flex;
		align-items: center;
		gap: var(--s-1);
		background: var(--floor);
		touch-action: pan-y;
		transition: transform var(--d-3) var(--e-out);
	}
	.xe-line.live {
		transition: none;
	}
	/* The name spans the row; value and badge share the second line with the sets. */
	.xe-body {
		flex: 1;
		min-width: 0;
		display: grid;
		grid-template-columns: var(--lead) minmax(0, 1fr) auto;
		column-gap: var(--lead-gap);
	}
	.xe-main {
		grid-column: 1 / -1;
		grid-row: 1 / span 2;
		display: grid;
		grid-template-columns: subgrid;
		grid-template-rows: subgrid;
		align-content: center;
		row-gap: 2px;
		min-height: var(--hit-session);
		padding: var(--s-2) 0;
		text-align: left;
		color: var(--bone);
	}
	.xe-lead {
		grid-column: 1;
		grid-row: 1 / span 2;
		align-self: center;
		display: grid;
		justify-items: center;
		font: 800 20px var(--f-num);
		font-variant-numeric: tabular-nums;
		color: var(--dust);
	}
	/* drawn by CSS so the number never becomes part of the row's text */
	.xe-lead::before {
		content: attr(data-n);
	}
	.lr-title {
		grid-column: 2 / -1;
		grid-row: 1;
		font: var(--t-item);
		overflow-wrap: anywhere;
	}
	.lr-sub {
		grid-column: 2;
		grid-row: 2;
		align-self: center;
		font: var(--t-small);
		color: var(--dust);
	}
	.xe-part {
		white-space: nowrap;
	}
	.xe-trail {
		grid-column: 3;
		grid-row: 2;
		position: relative;
		/* room for « 2 séries · 8–12 » on one line at 360 px */
		margin-left: calc(var(--s-1) - var(--lead-gap));
		display: flex;
		align-items: center;
		gap: var(--s-1);
	}
	.xe-grip,
	.xe-icon {
		flex: none;
		width: var(--hit-min);
		height: var(--hit-min);
		display: grid;
		place-items: center;
		color: var(--dust);
	}
	.xe-grip {
		touch-action: none;
		cursor: grab;
	}
	.xe-boxed {
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		color: var(--bone);
	}
	.xe-flip {
		display: grid;
		transform: rotate(180deg);
	}
	.xe-main:focus-visible,
	.xe-grip:focus-visible,
	.xe-icon:focus-visible,
	.xe-add:focus-visible,
	.xe-undo button:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	.xe-panel {
		display: grid;
		gap: var(--s-2);
		justify-items: stretch;
	}
	.xe-set {
		display: grid;
		gap: var(--s-2);
		padding-bottom: var(--s-2);
	}
	.xe-set + .xe-set {
		padding-top: var(--s-2);
		border-top: 1px solid var(--line);
	}
	.xe-set-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
		min-height: var(--hit-min);
	}
	.xe-done {
		display: flex;
		align-items: center;
		gap: var(--s-1);
		font: var(--t-small);
		color: var(--dust);
	}
	.xe-note {
		margin: 0;
		font: var(--t-small);
		color: var(--dust);
	}
	.xe-bands {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
	}
	.xe-load :global(.sq) {
		width: var(--hit-min);
		height: var(--hit-min);
		font-size: 22px;
	}
	.xe-load :global(.big) {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
	}
	.xe-load :global(small) {
		font: var(--t-data);
		margin-left: var(--s-1);
	}
	.xe-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--s-2);
	}
	.xe-spacer {
		flex: 1;
	}
	.xe-add {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-2);
		width: 100%;
		min-height: var(--hit-session);
		margin-top: var(--s-3);
		border: 2px dashed var(--outline);
		border-radius: var(--r-2);
		font: 600 16px/1.2 var(--f-txt);
		color: var(--bone);
	}
	.xe-live {
		margin: 0;
		min-height: 1.4em;
		font: var(--t-small);
		color: var(--dust);
	}
	.xe-undo {
		/* only « Annuler » takes a tap: the rows below stay usable */
		pointer-events: none;
		position: sticky;
		bottom: 0;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-3);
		min-height: var(--hit-session);
		padding-left: var(--s-4);
		background: var(--slab-2);
		border: 1px solid var(--line);
		border-radius: var(--r-1);
		font: 600 15px/1.3 var(--f-txt);
	}
	.xe-undo button {
		pointer-events: auto;
		flex: none;
		min-height: var(--hit-session);
		padding: 0 var(--s-4);
		font: 800 20px var(--f-num);
		text-transform: uppercase;
		text-decoration: underline;
		text-underline-offset: 6px;
	}
	@media (prefers-reduced-motion: reduce) {
		.xe-line,
		.xe-item.moving:not(.dragging) {
			transition: none;
		}
	}
</style>
