<script lang="ts">
	import { goBack } from '$lib/nav/back';
	import { EXERCISES } from '$lib/catalog';
	import {
		PAIN_ZONES,
		SWAP_REASONS,
		sharedWhy,
		swapRows,
		withCautions,
		zoneLabels,
		type SwapRow
	} from '$lib/coach-view';
	import { appendMany } from '$lib/db';
	import type { BodyZone, SwapReason } from '$lib/domain';
	import { getSessionController } from '$lib/session';
	import { Button, Chip, Icon, ListRow, Sheet, STR, TextAction, Zone, fmt } from '$lib/ui';
	import ExercisePicker from '../ExercisePicker.svelte';
	import { getHandsFree } from '../posee/live.svelte';

	const ctrl = getSessionController();

	const REASON_ICON = {
		no_equipment: 'equipment',
		pain: 'alert',
		not_today: 'clock',
		too_hard: 'intensity',
		other: 'more'
	} as const;

	let open = $state(true);
	$effect(() => {
		if (open) return getHandsFree().mute();
	});
	let reason = $state<SwapReason | null>(null);
	let zones = $state<BodyZone[]>([]);
	let busy = $state(false);
	let otherOpen = $state(false);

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

	const common = $derived(sharedWhy(rows));
	// the « faisable avec ton matériel » tail is the zone header, said once
	const note = (why: string) => why.replace(/, faisable avec ton matériel\.$/, '.');

	$effect(() => {
		if (ctrl.ready && !cur) back();
	});

	let left = false;
	function back() {
		if (left) return;
		left = true;
		goBack('/seance');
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

	async function swap(row: Pick<SwapRow, 'exerciseId' | 'sets' | 'suggestion'>) {
		if (busy || !cur) return;
		busy = true;
		await writeCautions();
		await ctrl.swapExercise(row.exerciseId, row.sets, reason, row.suggestion, cur.block.blockId);
		back();
	}

	async function skip() {
		if (busy) return;
		busy = true;
		await writeCautions();
		await ctrl.skipExercise(reason);
		back();
	}

	async function postpone() {
		if (busy) return;
		busy = true;
		await writeCautions();
		await ctrl.postponeExercise();
		back();
	}
</script>

<svelte:head><title>Helio — remplacer</title></svelte:head>

{#if cur}
	<div class="rp-bg" aria-hidden="true">{cur.name}</div>
	<Sheet bind:open label="Remplacer" title="Remplacer" onclose={back}>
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
						<span class="rp-chip"><Icon name={REASON_ICON[r.id]} size={18} />{r.label}</span>
					</Chip>
				{/each}
			</div>

			{#if pain}
				<div class="rp-pain" data-testid="pain-zones">
					<div class="rp-label">{STR['L-29'].question}</div>
					<div class="rp-zones">
						{#each PAIN_ZONES as z (z.zone)}
							<Chip
								text
								role="checkbox"
								selected={zones.includes(z.zone)}
								testid={`pain-zone-${z.zone}`}
								onclick={() => toggleZone(z.zone)}
							>
								{z.label}
							</Chip>
						{/each}
					</div>
					{#if zones.length}
						<p class="rp-effect" data-testid="pain-effect">
							{fmt(STR['L-29'].effect, { zone: zoneLabels(zones) })}
						</p>
					{/if}
				</div>
			{/if}

			<Zone kicker label="Faisables avec ton matériel">
				{#if common}<p class="rp-note rp-common">{note(common)}</p>{/if}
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
								{#if !common}<span class="rp-note">{note(row.why)}</span>{/if}
							</span>
							<span class="rp-value" data-testid="alt-value">{row.value}</span>
						</button>
					{:else}
						<p class="rp-note">Rien de faisable avec ton matériel pour le moment.</p>
					{/each}
					<ListRow
						icon="search"
						title={STR['L-34'].other}
						testid="swap-other"
						onclick={() => (otherOpen = true)}
					/>
				</div>
			</Zone>

			<div class="rp-actions">
				{#if !isLast}
					<p class="rp-note rp-diff">Passer : sans le faire. Reporter : après les autres.</p>
				{/if}
				<Button variant="ghost" testid="skip" disabled={busy} onclick={skip}>Passer</Button>
				{#if !isLast}
					<TextAction label="Reporter en fin" testid="postpone" onclick={postpone} />
				{/if}
			</div>
		</div>
	</Sheet>
	<Sheet bind:open={otherOpen} detent="full" column label={STR['L-34'].replace}>
		<div class="rp-pick">
			<ExercisePicker
				mode="replace"
				zones={activeZones}
				exclude={exerciseId}
				onpick={(row) => {
					otherOpen = false;
					// Same rule as the alternatives: the replaced block's remaining sets set the count.
					const count = Math.max(1, remaining.length);
					const sets = Array.from({ length: count }, (_, k) => ({
						...row.sets[Math.min(k, row.sets.length - 1)],
						index: k
					}));
					void swap({ ...row, sets });
				}}
			/>
		</div>
	</Sheet>
{/if}

<style>
	.rp-bg {
		flex: 1;
		padding: var(--s-7) var(--pad) 0;
		font: var(--t-h1);
		text-transform: uppercase;
		color: var(--dust);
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
	.rp-chip {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-2);
	}
	.rp-zones {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--s-2);
		margin-top: var(--s-2);
	}
	.rp-zones :global(.chip) {
		height: 48px;
		min-width: 0;
	}
	.rp-effect {
		font: var(--t-small);
		margin: var(--s-3) 0 0;
		padding-left: var(--s-3);
		border-left: 3px solid var(--pr);
	}
	/* R2: thin rule between two rows, owned by the second */
	.rp-alt + .rp-alt,
	.rp-alt + :global(.lr) {
		background: var(--rule-full);
	}
	.rp-alt {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: var(--hit-session);
		padding: var(--s-2) 0;
		text-align: left;
		color: var(--bone);
		font: var(--t-body);
	}
	.rp-grow b {
		font: var(--t-item);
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
	.rp-common {
		margin: var(--s-2) 0 0;
	}
	.rp-diff {
		margin: 0;
		text-align: center;
	}
	.rp-value {
		font: 800 24px/1.1 var(--f-num);
		font-variant-numeric: tabular-nums;
		color: var(--bone);
		text-align: right;
		flex: none;
		max-width: 45%;
	}
	.rp-pick {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.rp-actions {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: var(--s-1);
		margin-top: var(--s-3);
	}
	.rp-actions > :global(.ta-root) {
		align-self: center;
		margin: 0;
	}
</style>
