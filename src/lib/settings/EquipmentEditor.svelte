<script lang="ts">
	import { fmtKg } from '$lib/ui/format';
	import type { Snippet } from 'svelte';
	import { Chip, Icon, Zone } from '$lib/ui';
	import {
		BAND_CHOICES,
		BAND_TOKEN,
		FIXED_DUMBBELL_CHOICES,
		KETTLEBELL_CHOICES,
		dumbbellLoads,
		toggleBand,
		toggleWeight,
		type EquipmentDraft
	} from './equipment-draft';
	import MiniStepper from './MiniStepper.svelte';
	import Segmented from './Segmented.svelte';
	import SwitchRow from './SwitchRow.svelte';

	let {
		draft = $bindable(),
		variant,
		showVest = false,
		haptics = true
	}: {
		draft: EquipmentDraft;
		/** cards: onboarding grid; rows: "Mon matériel" with 56 px switches. */
		variant: 'cards' | 'rows';
		showVest?: boolean;
		haptics?: boolean;
	} = $props();

	const kg = fmtKg;
	const loads = $derived(dumbbellLoads(draft));
	const d = $derived(draft.dumbbells);
</script>

{#snippet section(
	id: string,
	label: string,
	on: boolean,
	toggle: () => void,
	wide: boolean,
	body?: Snippet
)}
	{#if variant === 'cards'}
		<div class="card" class:wide class:sel={on} data-testid={`eq-${id}`} data-on={on}>
			<button
				type="button"
				class="head"
				role="checkbox"
				aria-checked={on}
				aria-label={label}
				data-testid={`eq-${id}-toggle`}
				onclick={toggle}
			>
				<b>{label}</b>
				<span class="tick" aria-hidden="true">
					{#if on}<Icon name="check" size={16} />{/if}
				</span>
			</button>
			{#if on && body}<div class="body">{@render body()}</div>{/if}
		</div>
	{:else}
		<Zone>
			<div class="item" data-testid={`eq-${id}`} data-on={on}>
				<SwitchRow {label} checked={on} testid={`eq-${id}-toggle`} onchange={toggle} />
				{#if on && body}<div class="body">{@render body()}</div>{/if}
			</div>
		</Zone>
	{/if}
{/snippet}

{#snippet dumbbellBody()}
	<Segmented
		label="Type d’haltères"
		testid="dumbbell-mode"
		value={d.mode}
		options={[
			{ value: 'adjustable', label: 'Réglables' },
			{ value: 'fixed', label: 'Fixes' }
		]}
		onchange={(v) => (draft.dumbbells.mode = v as 'adjustable' | 'fixed')}
	/>
	{#if d.mode === 'adjustable'}
		<div class="mrow">
			<span class="t-data dust">Minimum</span>
			<MiniStepper
				label="Minimum"
				value={d.minKg}
				min={0.5}
				max={d.maxKg}
				step={1}
				unit="kg"
				{haptics}
				onchange={(v) => (draft.dumbbells.minKg = v)}
			/>
		</div>
		<div class="mrow">
			<span class="t-data dust">Maximum</span>
			<MiniStepper
				label="Maximum"
				value={d.maxKg}
				min={d.minKg}
				max={100}
				step={1}
				unit="kg"
				{haptics}
				onchange={(v) => (draft.dumbbells.maxKg = v)}
			/>
		</div>
		<div class="mrow">
			<span class="t-data dust">Pas</span>
			<MiniStepper
				label="Pas"
				value={d.stepKg}
				min={0.5}
				max={10}
				step={0.5}
				unit="kg"
				{haptics}
				onchange={(v) => (draft.dumbbells.stepKg = v)}
			/>
		</div>
	{:else}
		<div class="t-label">Paires que tu possèdes</div>
		<div class="pills" data-testid="fixed-pairs">
			{#each FIXED_DUMBBELL_CHOICES as w (w)}
				<Chip
					text
					role="checkbox"
					selected={d.fixedKg.includes(w)}
					testid={`pair-${w}`}
					onclick={() => (draft.dumbbells.fixedKg = toggleWeight(d.fixedKg, w))}
				>
					{kg(w)}
				</Chip>
			{/each}
		</div>
	{/if}
	{#if variant === 'rows'}
		<div class="t-label">Charges possibles par haltère</div>
		<div class="loads" data-testid="loads">
			{#each loads as w (w)}<span>{String(w).replace('.', ',')}</span>{:else}<span>
					aucune
				</span>{/each}
		</div>
	{/if}
{/snippet}

{#snippet benchBody()}
	<!-- Sub-option of Banc: only rendered while Banc is on, indented. -->
	<div class:indent={variant === 'rows'}>
		<SwitchRow
			label="Inclinable"
			checked={draft.bench.incline}
			testid="bench-incline"
			onchange={(v) => (draft.bench.incline = v)}
		/>
	</div>
{/snippet}

{#snippet bandsBody()}
	<div class="pills bands" data-testid="band-pills">
		{#each BAND_CHOICES as b (b.id)}
			<Chip
				text
				role="checkbox"
				selected={draft.bands.some((x) => x.id === b.id)}
				testid={`band-${b.id}`}
				onclick={() => (draft.bands = toggleBand(draft.bands, b))}
			>
				<span class="dot" style:background={`var(${BAND_TOKEN[b.id]})`} aria-hidden="true"></span>
				{b.label}
			</Chip>
		{/each}
	</div>
{/snippet}

{#snippet kettlebellBody()}
	<div class="pills" data-testid="kettlebell-weights">
		{#each KETTLEBELL_CHOICES as w (w)}
			<Chip
				text
				role="checkbox"
				selected={draft.kettlebell.weightsKg.includes(w)}
				testid={`kb-${w}`}
				onclick={() => (draft.kettlebell.weightsKg = toggleWeight(draft.kettlebell.weightsKg, w))}
			>
				{kg(w)}
			</Chip>
		{/each}
	</div>
{/snippet}

<div class="editor {variant}" data-testid="equipment-editor">
	{@render section(
		'dumbbells',
		'Haltères',
		d.on,
		() => (draft.dumbbells.on = !d.on),
		true,
		dumbbellBody
	)}
	{@render section(
		'bench',
		'Banc',
		draft.bench.on,
		() => (draft.bench.on = !draft.bench.on),
		false,
		benchBody
	)}
	{@render section(
		'pullup',
		'Barre de traction',
		draft.pullupBar,
		() => (draft.pullupBar = !draft.pullupBar),
		false
	)}
	{@render section(
		'bands',
		'Élastiques',
		draft.bands.length > 0,
		() => (draft.bands = draft.bands.length > 0 ? [] : [BAND_CHOICES[1]]),
		true,
		bandsBody
	)}
	{@render section(
		'kettlebell',
		'Kettlebell',
		draft.kettlebell.on,
		() => (draft.kettlebell.on = !draft.kettlebell.on),
		true,
		kettlebellBody
	)}
	{@render section(
		'barbell',
		'Barre et disques',
		draft.barbell,
		() => (draft.barbell = !draft.barbell),
		false
	)}
	{#if showVest}
		{@render section('vest', 'Gilet lesté', draft.vest, () => (draft.vest = !draft.vest), false)}
	{/if}
</div>

<style>
	.editor.cards {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--s-2);
	}
	.card {
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		padding: var(--s-3);
		min-height: 84px;
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.card.wide {
		grid-column: 1 / -1;
	}
	.card.sel {
		border-color: var(--selected);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: var(--s-2);
		width: 100%;
		min-height: var(--hit-min);
		text-align: left;
	}
	.tick {
		width: 20px;
		height: 20px;
		flex: none;
		border: 2px solid var(--line);
		border-radius: var(--r-1);
		display: grid;
		place-items: center;
	}
	.sel .tick {
		background: var(--bone);
		border-color: var(--bone);
		color: var(--floor);
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.rows .body {
		padding: var(--s-2) 0 var(--s-3);
	}
	.mrow {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
	.mrow > .t-data {
		width: 72px;
		flex: none;
	}
	.pills {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: var(--s-2);
	}
	.pills.bands {
		display: flex;
		flex-wrap: wrap;
	}
	.pills.bands :global(.chip) {
		flex: 1 1 auto;
		white-space: nowrap;
	}
	.indent {
		padding-left: var(--s-4);
	}
	.pills :global(.chip) {
		min-width: 0;
		height: var(--hit-min);
	}
	.dot {
		display: inline-block;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		margin-right: var(--s-1);
	}
	.loads {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-1);
	}
	.loads span {
		font: var(--t-data);
		font-size: 13px;
		padding: 2px 6px;
		border: 1px solid var(--line);
		border-radius: var(--r-1);
		color: var(--dust);
	}
	.t-label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.t-data {
		font: var(--t-data);
	}
	.dust {
		color: var(--dust);
	}
	.head:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
