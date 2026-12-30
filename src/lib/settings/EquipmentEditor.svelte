<script lang="ts">
	import { fmtKg } from '$lib/ui/format';
	import type { Snippet } from 'svelte';
	import { Chip, Icon, Zone, type IconName } from '$lib/ui';
	import {
		BAND_CHOICES,
		BAND_TOKEN,
		BAR_PLATE_CHOICES,
		DUMBBELL_PLATE_CHOICES,
		HANDLE_KG,
		FIXED_DUMBBELL_CHOICES,
		KETTLEBELL_CHOICES,
		dumbbellLoads,
		toggleBand,
		toggleWeight,
		type DumbbellMode,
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
	const freeSizes = $derived(
		DUMBBELL_PLATE_CHOICES.filter((s) => !d.plates.some((p) => p.kg === s))
	);

	const freeBarSizes = $derived(
		BAR_PLATE_CHOICES.filter((s) => !draft.bar.plates.some((p) => p.kg === s))
	);
	const BAR_WEIGHTS = [7, 10, 15, 20];

	function removeBarPlate(size: number) {
		draft.bar.plates = draft.bar.plates.filter((p) => p.kg !== size);
	}
	function addBarPlate(size: number) {
		draft.bar.plates = [...draft.bar.plates, { kg: size, count: 2 }].sort((a, b) => b.kg - a.kg);
	}

	function setPlateCount(i: number, count: number) {
		draft.dumbbells.plates[i].count = count;
	}
	function removePlate(i: number) {
		draft.dumbbells.plates = d.plates.filter((_, j) => j !== i);
	}
	function addPlate(size: number) {
		draft.dumbbells.plates = [...d.plates, { kg: size, count: 2 }].sort((a, b) => b.kg - a.kg);
	}
</script>

{#snippet section(
	id: string,
	label: string,
	on: boolean,
	toggle: () => void,
	wide: boolean,
	icon: IconName,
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
				<span class="ico"><Icon name={icon} size={22} /></span>
				<b>{label}</b>
				<span class="box"><Icon name={on ? 'check' : 'square'} size={18} /></span>
			</button>
			{#if on && body}<div class="body">{@render body()}</div>{/if}
		</div>
	{:else}
		<Zone>
			<div class="item" data-testid={`eq-${id}`} data-on={on}>
				<div class="irow">
					<span class="ico"><Icon name={icon} size={24} /></span>
					<SwitchRow {label} checked={on} testid={`eq-${id}-toggle`} onchange={toggle} />
				</div>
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
			{ value: 'fixed', label: 'Fixes' },
			{ value: 'plates', label: 'À disques' }
		]}
		onchange={(v) => (draft.dumbbells.mode = v as DumbbellMode)}
	/>
	<p class="hint">
		{#if d.mode === 'adjustable'}
			Des disques à monter sur une poignée ? Choisis «&nbsp;À&nbsp;disques&nbsp;».
		{:else if d.mode === 'fixed'}
			Des haltères d’un seul bloc, chacun avec son poids.
		{:else}
			Indique tes disques : Helio ne proposera que des charges que tu peux monter.
		{/if}
	</p>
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
	{:else if d.mode === 'plates'}
		<div class="mrow">
			<span class="t-data dust">Poignée</span>
			<MiniStepper
				label="Poids d’une poignée"
				value={d.handleKg ?? HANDLE_KG}
				min={0}
				max={10}
				step={0.5}
				unit="kg"
				{haptics}
				onchange={(v) => (draft.dumbbells.handleKg = v)}
			/>
		</div>
		<div class="t-label">Disques que tu possèdes</div>
		<div class="plates" data-testid="plate-rows">
			{#each d.plates as p, i (p.kg)}
				<div class="mrow" data-testid={`plate-${p.kg}`}>
					<span class="t-data dust plate-size"><Icon name="weight" size={16} />{kg(p.kg)}</span>
					<MiniStepper
						label={`Disques de ${kg(p.kg)}`}
						value={p.count}
						min={0}
						max={40}
						step={2}
						{haptics}
						onchange={(v) => setPlateCount(i, v)}
					/>
					<button
						type="button"
						class="rm"
						aria-label={`Retirer les disques de ${kg(p.kg)}`}
						data-testid={`plate-remove-${p.kg}`}
						onclick={() => removePlate(i)}
					>
						<Icon name="close" size={18} />
					</button>
				</div>
			{/each}
		</div>
		<p class="hint">Nombre de disques pour les deux poignées ensemble, par deux.</p>
		{#if freeSizes.length > 0}
			<div class="t-label">Ajouter une taille</div>
			<div class="pills" data-testid="plate-add">
				{#each freeSizes as s (s)}
					<Chip text testid={`plate-add-${s}`} onclick={() => addPlate(s)}>+ {kg(s)}</Chip>
				{/each}
			</div>
		{/if}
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
	{#if d.mode === 'plates'}
		<div class="t-label">Charges possibles par haltère</div>
		<p class="t-data" data-testid="loads">
			{loads.length > 0
				? `${loads.map((w) => String(w).replace('.', ',')).join(' · ')} kg`
				: 'aucune'}
		</p>
	{:else if variant === 'rows'}
		<p class="hint" data-testid="loads">
			{loads.length}
			{loads.length > 1 ? 'charges possibles' : 'charge possible'} par haltère.
		</p>
	{/if}
{/snippet}

{#snippet barbellBody()}
	<div class="mrow">
		<span class="t-data dust">Barre nue</span>
		<MiniStepper
			label="Poids de la barre nue"
			value={draft.bar.kg}
			min={0}
			max={40}
			step={0.5}
			unit="kg"
			{haptics}
			onchange={(v) => (draft.bar.kg = v)}
		/>
	</div>
	<div class="pills" role="group" aria-label="Poids de barre courants">
		{#each BAR_WEIGHTS as w (w)}
			<Chip
				text
				selected={draft.bar.kg === w}
				testid={`bar-quick-${w}`}
				onclick={() => (draft.bar.kg = w)}
			>
				{kg(w)}
			</Chip>
		{/each}
	</div>
	<div class="t-label">Disques de la barre</div>
	<div class="plates" data-testid="bar-plate-rows">
		{#each draft.bar.plates as p, i (p.kg)}
			<div class="mrow" data-testid={`bar-plate-${p.kg}`}>
				<span class="t-data dust plate-size"><Icon name="weight" size={16} />{kg(p.kg)}</span>
				<MiniStepper
					label={`Disques de barre de ${kg(p.kg)}`}
					value={p.count}
					min={0}
					max={40}
					step={2}
					{haptics}
					onchange={(v) => (draft.bar.plates[i].count = v)}
				/>
				<button
					type="button"
					class="rm"
					aria-label={`Retirer les disques de barre de ${kg(p.kg)}`}
					data-testid={`bar-plate-remove-${p.kg}`}
					onclick={() => removeBarPlate(p.kg)}
				>
					<Icon name="close" size={18} />
				</button>
			</div>
		{/each}
	</div>
	<p class="hint">Nombre total de disques, les deux côtés ensemble.</p>
	{#if freeBarSizes.length > 0}
		<div class="t-label">Ajouter une taille</div>
		<div class="pills" data-testid="bar-plate-add">
			{#each freeBarSizes as s (s)}
				<Chip text testid={`bar-plate-add-${s}`} onclick={() => addBarPlate(s)}>+ {kg(s)}</Chip>
			{/each}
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
		'dumbbell',
		dumbbellBody
	)}
	{@render section(
		'bench',
		'Banc',
		draft.bench.on,
		() => (draft.bench.on = !draft.bench.on),
		false,
		'bench',
		benchBody
	)}
	{@render section(
		'pullup',
		'Barre de traction',
		draft.pullupBar,
		() => (draft.pullupBar = !draft.pullupBar),
		false,
		'pullup'
	)}
	{@render section(
		'bands',
		'Élastiques',
		draft.bands.length > 0,
		() => (draft.bands = draft.bands.length > 0 ? [] : [BAND_CHOICES[1]]),
		true,
		'band',
		bandsBody
	)}
	{@render section(
		'kettlebell',
		'Kettlebell',
		draft.kettlebell.on,
		() => (draft.kettlebell.on = !draft.kettlebell.on),
		true,
		'kettlebell',
		kettlebellBody
	)}
	{@render section(
		'barbell',
		'Barre et disques',
		draft.barbell,
		() => (draft.barbell = !draft.barbell),
		draft.barbell,
		'barbell',
		barbellBody
	)}
	{#if showVest}
		{@render section(
			'vest',
			'Gilet lesté',
			draft.vest,
			() => (draft.vest = !draft.vest),
			false,
			'vest'
		)}
	{/if}
</div>

<style>
	.editor.cards {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--s-3);
	}
	.editor.rows {
		display: flex;
		flex-direction: column;
		margin-top: var(--s-2);
	}
	/* UI-HIERARCHIE.md R2-R3: one list of equipment, one inset rule between items; an item switched
	   on with settings becomes one card (its row and its settings), bleeding by --s-2 so its icon
	   and label stay in the list's columns, with no rule touching it */
	.rows > :global(.cz) {
		margin-top: 0;
	}
	.rows > :global(.cz + .cz) {
		background: var(--rule-inset);
	}
	.rows > :global(.cz:has(.item > .body)) {
		margin: var(--s-3) calc(-1 * var(--s-2));
		padding: 0 var(--s-2);
		background: var(--slab);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
	}
	.rows > :global(.cz:has(.item > .body) + .cz) {
		background: none;
	}
	.rows .irow {
		gap: var(--lead-gap);
	}
	.rows .irow .ico {
		width: var(--lead);
	}
	.rows .irow :global(.row) {
		min-height: 64px;
	}
	.rows .irow :global(.lbl) {
		font: var(--t-item);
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
	/* Half-width cards: keeps "Inclinable" clear of its switch. */
	.card:not(.wide) .body :global(.lbl) {
		font: var(--t-small);
	}
	.card.wide {
		grid-column: 1 / -1;
	}
	/* R5: a chosen card is filled with --bone under its label (no tick, no thick outline) */
	.card.sel {
		border-color: var(--selected);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		justify-content: flex-start;
		gap: var(--s-2);
		width: calc(100% + 2 * var(--s-3));
		min-height: var(--hit-min);
		margin: calc(var(--s-3) * -1) calc(var(--s-3) * -1) 0;
		padding: var(--s-3);
		text-align: left;
	}
	.sel .head {
		background: var(--selected);
		color: var(--floor);
	}
	.ico {
		display: inline-flex;
		flex: none;
		color: var(--dust);
	}
	.sel .ico {
		color: inherit;
	}
	.box {
		display: grid;
		margin-left: auto;
		color: var(--dust);
	}
	.sel .box {
		color: inherit;
	}
	.irow {
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.irow :global(.row) {
		flex: 1;
	}
	.hint {
		font: var(--t-small);
		line-height: 1.5;
		color: var(--dust);
	}
	.plates {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.plate-size {
		display: inline-flex;
		align-items: center;
		gap: var(--s-1);
	}
	.rm {
		display: grid;
		place-items: center;
		flex: none;
		width: var(--hit-min);
		height: var(--hit-min);
		color: var(--dust);
	}
	.rm:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.rows .body {
		padding: 0 0 var(--s-4);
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
