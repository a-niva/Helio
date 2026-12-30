<!--
  One end of a plate-loaded bar (or dumbbell handle), with the plate palette and the bare bar
  setting. Displays and reports loads only; nothing is written to the journal here.
-->
<script lang="ts">
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import type { Equipment, Exercise } from '$lib/domain';
	import { fmtKg, formatNumber } from '$lib/ui/format';
	import { durationToken, prefersReducedMotion } from '$lib/ui/motion';
	import {
		BAR_MAX_KG,
		BAR_SHORTCUTS,
		BAR_STEP_KG,
		addPlate,
		decompose,
		layoutPlates,
		loadingContext,
		plateToken,
		remaining,
		sideKg,
		totalFromSide,
		type LoaderMode
	} from './loading';

	let {
		equipment,
		mode,
		totalKg,
		onchange,
		onbarchange,
		pair = true,
		exercise
	}: {
		equipment: Equipment;
		mode: LoaderMode;
		totalKg: number;
		onchange: (totalKg: number) => void;
		onbarchange?: (barKg: number) => void;
		/** Dumbbells: both hands loaded alike, so the plates are shared between them. */
		pair?: boolean;
		exercise?: Exercise;
	} = $props();

	const context = $derived(loadingContext(equipment, mode, pair, exercise));
	const stock = $derived(context?.stock ?? []);
	/** Overridden locally so the bar answers before the equipment is saved. */
	let baseKg = $derived(context?.baseKg ?? 0);

	interface Placed {
		id: number;
		kg: number;
	}
	let nextId = 0;
	let placed = $state.raw<Placed[]>([]);

	/** Keeps the ids of plates already drawn, so only the new ones slide in. */
	function place(side: number[]) {
		const pool = [...placed];
		placed = side.map((kg) => {
			const i = pool.findIndex((p) => p.kg === kg);
			return i < 0 ? { id: nextId++, kg } : pool.splice(i, 1)[0];
		});
	}

	function sync() {
		const side = placed.map((p) => p.kg);
		if (totalFromSide(baseKg, side) !== totalKg) place(decompose(totalKg, baseKg, stock).side);
	}

	untrack(sync);
	$effect.pre(() => {
		void totalKg;
		void context;
		untrack(sync);
	});

	const side = $derived(placed.map((p) => p.kg));
	const total = $derived(totalFromSide(baseKg, side));
	const unreachable = $derived(
		context !== null && total !== totalKg && !decompose(totalKg, baseKg, stock).exact
	);
	// only the plates the user owns
	const sizes = $derived(
		[...new Set(stock.filter((p) => p.count > 0).map((p) => p.kg))].sort((a, b) => b - a)
	);

	// Drawing frame, in SVG units.
	const W = 328;
	const H = 188;
	const MID = H / 2;
	const STOP_X = 46;
	const SLEEVE_X = STOP_X + 14;
	const SLEEVE_END = W - 6;
	const layout = $derived(layoutPlates(side, SLEEVE_END - SLEEVE_X - 4));

	function put(next: number[]) {
		place(next);
		onchange(totalFromSide(baseKg, next));
	}

	function take(id: number) {
		put(placed.filter((p) => p.id !== id).map((p) => p.kg));
	}

	function setBar(kg: number) {
		const next = Math.min(BAR_MAX_KG, Math.max(0, kg));
		if (next === baseKg) return;
		baseKg = next;
		onbarchange?.(next);
		onchange(totalFromSide(next, side));
	}

	function onKey(e: KeyboardEvent, id: number) {
		if (e.key !== 'Enter' && e.key !== ' ') return;
		e.preventDefault();
		take(id);
	}

	/** New plates slide along the sleeve; a plain fade under reduced motion. */
	// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Svelte transition signature
	function slide(_node: Element) {
		const reduced = prefersReducedMotion();
		return {
			duration: durationToken(reduced ? '--d-2' : '--d-4', reduced ? 120 : 320),
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number, u: number) =>
				reduced
					? `opacity:${t}`
					: `opacity:${Math.min(1, t * 2)};transform:translateX(${u * 140}px)`
		};
	}

	let barOpen = $state(false);

	const paint = (kg: number) => `var(${plateToken(kg)})`;
	const ink = (kg: number) => `var(${plateToken(kg)}-ink)`;
</script>

<div class="loader" data-testid="bar-loader">
	{#if !context}
		<p class="empty">
			{mode === 'barbell'
				? 'Ajoute « Barre et disques » dans Mon matériel pour monter ta barre.'
				: 'Ajoute des haltères à disques dans Mon matériel pour monter ta poignée.'}
		</p>
	{:else}
		<div class="head" aria-live="polite">
			<span class="total" data-testid="loader-total">{fmtKg(total)}</span>
			<span class="detail" data-testid="loader-side">
				{context.name}
				{fmtKg(baseKg)}{side.length > 0
					? ` + 2 × ${fmtKg(sideKg(side))}`
					: mode === 'dumbbell'
						? ' nue'
						: ' sans disque'}{pair && mode === 'dumbbell' ? ' · par haltère' : ''}
			</span>
			{#if unreachable}
				<span class="warn" role="status">
					{fmtKg(totalKg)} n’est pas montable avec tes disques.
				</span>
			{/if}
		</div>

		<svg viewBox="0 0 {W} {H}" role="group" aria-label="Disques d’un côté">
			<g aria-hidden="true">
				{#if mode === 'barbell'}
					<rect class="shaft" x="0" y={MID - 5} width={STOP_X} height="10" />
				{:else}
					<rect class="shaft" x="0" y={MID - 13} width={STOP_X} height="26" rx="4" />
					{#each [8, 14, 20, 26, 32, 38] as x (x)}
						<line class="knurl" x1={x} y1={MID - 11} x2={x - 4} y2={MID + 11} />
					{/each}
				{/if}
				<rect class="sleeve" x={SLEEVE_X} y={MID - 9} width={SLEEVE_END - SLEEVE_X} height="18" />
				<rect class="stop" x={STOP_X} y={MID - 24} width="12" height="48" rx="3" />
			</g>
			{#each placed as p, i (p.id)}
				{@const shape = layout[i]}
				<g class="seat" style:transform="translateX({SLEEVE_X + shape.x}px)">
					<g
						class="plate"
						role="button"
						tabindex="0"
						aria-label="Retirer un disque de {fmtKg(p.kg)}"
						data-testid="plate-on-{p.kg}"
						transition:slide
						onclick={() => take(p.id)}
						onkeydown={(e) => onKey(e, p.id)}
					>
						<rect class="hit" x="0" y="0" width={shape.width} height={H} />
						<rect
							class="disc"
							x="0"
							y={MID - shape.height / 2}
							width={shape.width}
							height={shape.height}
							rx="5"
							style:fill={paint(p.kg)}
						/>
						<text
							transform="translate({shape.width / 2} {MID}) rotate(-90)"
							style:fill={ink(p.kg)}
							style:font-size="{Math.min(15, Math.max(9, shape.width * 0.7))}px"
						>
							{formatNumber(p.kg)}
						</text>
					</g>
				</g>
			{/each}
		</svg>

		<div class="palette" role="group" aria-label="Ajouter un disque de chaque côté">
			{#each sizes as kg (kg)}
				{@const left = remaining(stock, side, kg)}
				{@const used = side.includes(kg)}
				<button
					type="button"
					class="chip press-c"
					class:used
					data-testid="palette-{kg}"
					disabled={left <= 0}
					aria-label="Ajouter un disque de {fmtKg(kg)} par côté{left <= 0 ? ' (tous posés)' : ''}"
					onclick={() => put(addPlate(side, kg, stock))}
				>
					<span class="coin" style:background={paint(kg)} style:color={ink(kg)}>
						{formatNumber(kg)}
					</span>
					<small>{left > 0 ? `reste ${left}` : 'posé'}</small>
				</button>
			{/each}
			<button
				type="button"
				class="chip press-c"
				aria-label="Retirer le dernier disque"
				data-testid="plate-undo"
				disabled={side.length === 0}
				onclick={() => take(placed[placed.length - 1].id)}
			>
				<span class="coin back"><Icon name="minus" /></span>
			</button>
		</div>

		{#if mode === 'barbell'}
			<div class="bar" data-testid="bar-setting">
				<button
					type="button"
					class="toggle press-c"
					data-testid="bar-toggle"
					aria-expanded={barOpen}
					onclick={() => (barOpen = !barOpen)}
				>
					{context.name} nue · <span data-testid="bar-kg">{fmtKg(baseKg)}</span>
				</button>
			</div>
			{#if barOpen}
				<div class="row">
					<button
						type="button"
						class="sq press-c"
						aria-label="Barre plus légère de 0,5 kg"
						disabled={baseKg <= 0}
						onclick={() => setBar(baseKg - BAR_STEP_KG)}
					>
						−
					</button>
					<output>{fmtKg(baseKg)}</output>
					<button
						type="button"
						class="sq press-c"
						aria-label="Barre plus lourde de 0,5 kg"
						disabled={baseKg >= BAR_MAX_KG}
						onclick={() => setBar(baseKg + BAR_STEP_KG)}
					>
						+
					</button>
				</div>
				<div class="shortcuts">
					{#each BAR_SHORTCUTS as kg (kg)}
						<button
							type="button"
							class="short press-c"
							aria-label="Barre de {fmtKg(kg)}"
							aria-pressed={baseKg === kg}
							data-testid="bar-shortcut-{kg}"
							onclick={() => setBar(kg)}
						>
							{kg}
						</button>
					{/each}
				</div>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.loader {
		display: flex;
		flex-direction: column;
		gap: var(--s-4);
		width: 100%;
		max-width: 420px;
		min-width: 0;
		margin: 0 auto;
	}
	.empty {
		font: var(--t-small);
		color: var(--dust);
	}
	.head {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}
	.total {
		font: var(--t-value);
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	/* clear of the « g » above; the drawing below has room to spare */
	.detail {
		margin-block: var(--s-2) calc(-1 * var(--s-2));
	}
	.detail,
	.warn {
		font: var(--t-small);
		color: var(--dust);
	}
	.warn {
		color: var(--caution);
	}
	svg {
		display: block;
		width: 100%;
		/* the drawing carries its own air: with six plate weights every line fits at 360 x 780 */
		margin-bottom: calc(-1 * var(--s-3));
		height: auto;
		overflow: hidden;
	}
	.shaft {
		fill: var(--mute);
	}
	.knurl {
		stroke: var(--floor);
		stroke-width: 1.5;
	}
	.sleeve {
		fill: var(--dust);
	}
	.stop {
		fill: var(--bone);
	}
	.seat {
		transition: transform var(--d-3) var(--e-out);
	}
	.plate {
		cursor: pointer;
		outline: none;
	}
	.hit {
		fill: transparent;
	}
	.disc {
		stroke: var(--line);
		stroke-width: 1;
	}
	.plate:focus-visible .disc {
		stroke: var(--coach);
		stroke-width: 3;
	}
	text {
		font-family: var(--f-num);
		font-weight: 800;
		text-anchor: middle;
		dominant-baseline: central;
		pointer-events: none;
	}
	button:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	button:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
	/* wraps with the last row centred */
	.palette {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--s-2);
	}
	.chip {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: var(--pill-y) 0;
		width: calc((100% - 3 * var(--s-2)) / 4);
		min-height: var(--hit-session);
		border: var(--b-2) solid var(--outline);
		border-radius: var(--r-2);
	}
	.coin {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		font: 800 20px var(--f-num);
	}
	/* a plate on the bar is outlined; when none is left only its coin dims */
	.chip:disabled {
		border-color: var(--line);
	}
	.chip.used {
		border-color: var(--bone);
	}
	.chip.used:disabled {
		opacity: 1;
	}
	.chip.used:disabled .coin {
		opacity: 0.3;
	}
	small {
		font: var(--t-label);
		line-height: 1;
		color: var(--dust);
	}
	.coin.back {
		background: var(--slab-2);
	}
	.bar {
		display: flex;
		margin-top: calc(-1 * var(--s-2));
		flex-direction: column;
		gap: var(--s-2);
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.row {
		justify-content: center;
	}
	.toggle {
		align-self: center;
		min-height: var(--hit-min);
		padding: 0 var(--s-4);
		font: 600 15px var(--f-txt);
		color: var(--dust);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.sq {
		width: var(--hit-session);
		height: var(--hit-session);
		flex: none;
		background: var(--slab-2);
		border-radius: var(--r-2);
		font: 700 28px/1 var(--f-txt);
	}
	output {
		min-width: 88px;
		text-align: center;
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
	}
	.shortcuts {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--s-2);
	}
	.short {
		min-height: var(--hit-min);
		border: var(--b-2) solid var(--outline);
		border-radius: var(--r-2);
		font: 800 20px var(--f-num);
	}
	.short[aria-pressed='true'] {
		background: var(--selected);
		border-color: var(--selected);
		color: var(--floor);
	}
	@media (prefers-reduced-motion: reduce) {
		.seat {
			transition: none;
		}
	}
</style>
