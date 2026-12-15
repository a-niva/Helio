<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { EXERCISES } from '$lib/catalog';
	import {
		PAIN_ZONES,
		SWAP_REASONS,
		muscleOf,
		swapRows,
		withCautions,
		zoneLabels,
		type SwapRow
	} from '$lib/coach-view';
	import { appendMany } from '$lib/db';
	import type { BodyZone, SwapReason } from '$lib/domain';
	import { getSessionController } from '$lib/session';
	import { Button, Chip, Icon, Sheet, STR, fmt } from '$lib/ui';

	const ctrl = getSessionController();

	let open = $state(true);
	let reason = $state<SwapReason | null>(null);
	let zones = $state<BodyZone[]>([]);
	let busy = $state(false);

	const cur = $derived(ctrl.current);
	const exerciseId = $derived(cur?.block.exerciseId ?? '');
	const remaining = $derived(cur ? cur.block.sets.slice(cur.setIndex) : []);
	const pain = $derived(reason === 'pain');
	const activeZones = $derived(pain ? zones : []);
	const isLast = $derived(
		!!cur && ctrl.session?.blocks.at(-1)?.block.blockId === cur.block.blockId
	);

	const ctx = $derived(
		withCautions(
			{
				now: Date.now(),
				events: ctrl.events,
				catalog: EXERCISES,
				equipment: ctrl.equipment,
				settings: ctrl.settings
			},
			activeZones,
			exerciseId
		)
	);
	const rows = $derived(cur ? swapRows(ctx, exerciseId, reason, remaining, ctrl.equipment) : []);

	$effect(() => {
		if (ctrl.ready && !cur) void back();
	});

	function back() {
		return goto(resolve('/seance'));
	}

	function pickReason(r: SwapReason) {
		reason = reason === r ? null : r;
		if (reason !== 'pain') zones = [];
	}

	function toggleZone(z: BodyZone) {
		zones = zones.includes(z) ? zones.filter((x) => x !== z) : [...zones, z];
	}

	async function writeCautions() {
		if (!activeZones.length) return;
		await appendMany(
			activeZones.map((zone) => ({
				type: 'CautionReported' as const,
				payload: { zone, exerciseId }
			}))
		);
	}

	async function swap(row: SwapRow) {
		if (busy || !cur) return;
		busy = true;
		await writeCautions();
		await ctrl.swapExercise(row.exerciseId, row.sets, reason, row.suggestion, cur.block.blockId);
		await back();
	}

	async function skip() {
		if (busy) return;
		busy = true;
		await writeCautions();
		await ctrl.skipExercise(reason);
		await back();
	}

	async function postpone() {
		if (busy) return;
		busy = true;
		await writeCautions();
		await ctrl.postponeExercise();
		await back();
	}
</script>

<svelte:head><title>Helio — remplacer</title></svelte:head>

{#if cur}
	<div class="rp-bg" aria-hidden="true">{cur.name}</div>
	<Sheet bind:open label="Remplacer" title="Remplacer" onclose={() => void back()}>
		<div class="rp" data-testid="replace-sheet">
			<p class="rp-sub">{cur.name}</p>

			<div class="rp-label">Pourquoi ? · facultatif</div>
			<div class="rp-chips" role="group" aria-label="Pourquoi ?">
				{#each SWAP_REASONS as r (r.id)}
					<Chip
						text
						role="checkbox"
						selected={reason === r.id}
						testid={`reason-${r.id}`}
						onclick={() => pickReason(r.id)}
					>
						{r.label}
					</Chip>
				{/each}
			</div>

			{#if pain}
				<div class="rp-pain" data-testid="pain-zones">
					<div class="rp-label">{STR['L-29'].question}</div>
					<div class="rp-zones">
						{#each PAIN_ZONES as z (z.zone)}
							<button
								type="button"
								class="rp-zone"
								class:sel={zones.includes(z.zone)}
								aria-pressed={zones.includes(z.zone)}
								data-testid={`pain-zone-${z.zone}`}
								onclick={() => toggleZone(z.zone)}
							>
								{#if zones.includes(z.zone)}<Icon name="check" size={16} />{/if}{z.label}
							</button>
						{/each}
					</div>
					{#if zones.length}
						<p class="rp-effect" data-testid="pain-effect">
							{fmt(STR['L-29'].effect, { zone: zoneLabels(zones) })}
						</p>
					{/if}
				</div>
			{/if}

			<div class="rp-label rp-gap">Faisables avec ton matériel</div>
			<div class="rp-list" data-testid="alternatives">
				{#each rows as row (row.exerciseId)}
					<button
						type="button"
						class="rp-alt"
						disabled={busy}
						data-testid="alt-row"
						onclick={() => void swap(row)}
					>
						<span class="rp-grow">
							<b>{row.name}</b>
							<span class="rp-note">{muscleOf(ctx, row.exerciseId)} · {row.why}</span>
						</span>
						<span class="rp-value" data-testid="alt-value">{row.value}</span>
					</button>
				{:else}
					<p class="rp-note">Rien de faisable avec ton matériel pour l'instant.</p>
				{/each}
			</div>

			<div class="rp-actions">
				<Button variant="ghost" testid="postpone" disabled={busy || isLast} onclick={postpone}>
					Reporter en fin
				</Button>
				<Button variant="ghost" testid="skip" disabled={busy} onclick={skip}>Passer</Button>
			</div>
		</div>
	</Sheet>
{/if}

<style>
	.rp-bg {
		flex: 1;
		padding: var(--s-7) var(--pad) 0;
		font: var(--t-h1);
		text-transform: uppercase;
		opacity: 0.35;
	}
	.rp-sub {
		font: var(--t-small);
		color: var(--dust-on-slab);
		margin: 0;
	}
	.rp-label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust-on-slab);
		margin-top: var(--s-4);
	}
	.rp-gap {
		margin-top: var(--s-5);
	}
	.rp-chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
		margin-top: var(--s-2);
	}
	.rp-chips > :global(*) {
		flex: 1 1 40%;
		min-height: 48px;
	}
	.rp-zones {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--s-2);
		margin-top: var(--s-2);
	}
	.rp-zone {
		min-height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-1);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		font: 600 14px var(--f-txt);
		color: var(--bone);
	}
	.rp-zone.sel {
		border-color: var(--pr);
		color: var(--pr-text);
	}
	.rp-effect {
		font: var(--t-small);
		margin: var(--s-3) 0 0;
		padding-left: var(--s-3);
		border-left: 3px solid var(--pr);
	}
	.rp-list {
		margin-top: var(--s-2);
	}
	.rp-alt {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: 64px;
		padding: var(--s-2) 0;
		border-bottom: 1px solid var(--line);
		text-align: left;
		color: var(--bone);
		font: var(--t-body);
	}
	.rp-alt:disabled {
		opacity: 0.5;
	}
	.rp-grow {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.rp-note {
		font: var(--t-small);
		color: var(--dust-on-slab);
	}
	.rp-value {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
		color: var(--coach);
		text-align: right;
		flex: none;
		max-width: 45%;
	}
	.rp-actions {
		display: flex;
		gap: var(--s-2);
		margin-top: var(--s-4);
	}
	.rp-actions > :global(*) {
		flex: 1;
	}
</style>
