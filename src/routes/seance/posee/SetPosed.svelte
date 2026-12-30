<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Button,
		FitTitle,
		GhostDigits,
		HoldToConfirm,
		Icon,
		PosedLayout,
		RepColumn,
		VoiceCounter
	} from '$lib/ui';
	import { VT_NAMES } from '$lib/ui/motion';
	import { STR } from '$lib/ui/strings.fr';
	import { formatLoad, getSessionController } from '$lib/session';
	import SessionHeader from '../SessionHeader.svelte';
	import NoticeLine from '../NoticeLine.svelte';
	import VoiceBanner from './VoiceBanner.svelte';
	import VoiceFooter from './VoiceFooter.svelte';
	import { getHandsFree } from './live.svelte';

	/** The screen goes dark after this long without a number, a keyword or a touch (E05-07). */
	const SLEEP_MS = 20_000;

	const TAP_GUARD_MS = 700;

	const ctrl = getSessionController();
	const hf = getHandsFree();

	const cur = $derived(ctrl.current);
	const planned = $derived(cur?.planned);
	const bridge = $derived(hf.bridgeState);
	// What is shown is what a hold would log: the planned reps (marked « prévu ») until the voice counts
	const shown = $derived(bridge.count ?? ctrl.draft.reps ?? 0);
	const low = $derived(planned?.repsMin ?? planned?.plannedReps ?? 0);
	const high = $derived(planned?.repsMax ?? planned?.plannedReps ?? 0);
	const counterState = $derived(
		bridge.count === null ? 'ghost' : high > 0 && bridge.count > high ? 'over' : 'counting'
	);

	function step(delta: number) {
		hf.bridge.adjust(delta);
	}
	const sideLabel = $derived(ctrl.side === 'left' ? STR['L-20'].left : STR['L-20'].right);

	let lastEvent = $state(Date.now());
	let now = $state(Date.now());
	// « Commencer » and « Série faite » share the same spot: a double tap must not log the set
	let locked = $state(true);
	const asleep = $derived(now - lastEvent >= SLEEP_MS);

	$effect(() => {
		void ctrl.sideSwitching;
		locked = true;
		const id = setTimeout(() => (locked = false), TAP_GUARD_MS);
		return () => clearTimeout(id);
	});

	onMount(() => {
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});

	$effect(() => {
		// any number, keyword or change of count wakes the screen
		void bridge.countSeq;
		void bridge.keyword;
		void bridge.count;
		lastEvent = Date.now();
		now = lastEvent;
	});

	$effect(() => {
		if (bridge.count !== null) hf.markHintSeen();
	});

	function touch() {
		lastEvent = Date.now();
		now = lastEvent;
		hf.noteTap();
	}
</script>

{#if cur && planned}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="fill" data-testid="set-posed" onpointerdown={touch}>
		<HoldToConfirm
			exclude="button"
			haptic={false}
			disabledUntil={hf.lockedUntil}
			label="Valider la série"
			onconfirm={() => void ctrl.validate()}
		>
			<PosedLayout>
				{#snippet header()}
					<SessionHeader posed />
					<VoiceBanner />
				{/snippet}
				{#snippet context()}
					<div
						class="name"
						data-testid="posed-context"
						style:view-transition-name={VT_NAMES.exerciseTitle}
					>
						<FitTitle text={cur.name} />
						{#if ctrl.draft.load.kind !== 'none'}
							<span class="load" data-testid="posed-load">
								{formatLoad(ctrl.draft.load, ctrl.equipment)}
							</span>
						{/if}
						{#if ctrl.unilateral}
							<span class="side" data-testid="side-label">{sideLabel}</span>
						{/if}
					</div>
					<span>
						{cur.open ? cur.number : cur.setIndex + 1}{#if !cur.open}<span class="dust">
								/{cur.setCount}
							</span>{/if}
					</span>
				{/snippet}
				{#snippet main()}
					{#if ctrl.sideSwitching}
						<div class="switch" data-testid="side-switch">
							<span class="sp-dir">Gauche → droite</span>
							<span class="giant" data-testid="side-count">
								<GhostDigits text={String(ctrl.sideSwitchRemainingS)} />
							</span>
							<span class="sp-sub">{STR['L-20'].switch}</span>
						</div>
					{:else}
						<!-- 8C: the count on the left, its column on the right (vision v4 §5.2) -->
						<div class="sp-board">
							<div class="vt-counter" style:view-transition-name={VT_NAMES.heroNumber}>
								<VoiceCounter
									value={shown}
									state={counterState}
									size="huge"
									posedSize={hf.counterSize}
								/>
							</div>
							<RepColumn value={shown} min={low} max={high} planned={bridge.count === null} />
							{#if bridge.rejected}
								{#key bridge.rejected.at}
									<span class="rj-num" data-testid="rejected-number" aria-hidden="true">
										{bridge.rejected.n}&nbsp;?
									</span>
								{/key}
							{/if}
						</div>
						<div class="adj">
							<button
								type="button"
								class="adjb"
								data-testid="posed-minus"
								aria-label="Moins une répétition"
								onclick={() => step(-1)}
							>
								<Icon name="minus" size={32} />
							</button>
							<span class="data dust">cible {low === high ? low : `${low}–${high}`}</span>
							<button
								type="button"
								class="adjb"
								data-testid="posed-plus"
								aria-label="Plus une répétition"
								onclick={() => step(1)}
							>
								<Icon name="plus" size={32} />
							</button>
						</div>
					{/if}
				{/snippet}
				{#snippet footer()}
					<div class="sp-foot">
						{#if hf.listening && !ctrl.sideSwitching && !hf.hintSeen && bridge.count === null}
							<p class="hint" data-testid="first-hint">{STR['L-05']}</p>
						{/if}
						{#if hf.listening || hf.indicator === 'unavailable'}
							<VoiceFooter hint={STR['L-06']} touch={STR['L-06']} />
						{/if}
						<div class="sp-act">
							<Button variant="ghost" testid="hand-mode" onclick={() => hf.takeInHand()}>
								Régler
							</Button>
							{#if ctrl.sideSwitching}
								<Button
									size="xl"
									testid="side-go"
									disabled={locked}
									onclick={() => ctrl.skipSideSwitch()}
								>
									{STR['L-20'].right}
								</Button>
							{:else}
								<Button
									size="xl"
									testid="set-done"
									disabled={locked}
									onclick={() => void hf.finishByTap()}
								>
									Série faite
									<Icon name="check" size={30} />
								</Button>
							{/if}
						</div>
					</div>
				{/snippet}
			</PosedLayout>
			{#if asleep}<div class="veil" data-testid="posed-veil" aria-hidden="true"></div>{/if}
		</HoldToConfirm>
		<NoticeLine posed />
	</div>
{/if}

<style>
	.fill {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		background: var(--posed);
	}
	.fill > :global(.hold) {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.name {
		min-width: 0;
	}
	.side {
		display: block;
		margin-top: var(--s-1);
		font: var(--t-ctx);
		text-transform: uppercase;
		color: var(--dust);
	}
	.load {
		display: block;
		margin-top: var(--s-1);
		font: var(--t-ctx);
		text-transform: none;
	}
	/* The objective, not a count yet: greyed until the first rep */
	.vt-counter :global(.counter.ghost) {
		color: var(--dust);
	}
	.sp-foot {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.sp-act {
		display: flex;
		align-items: stretch;
		gap: var(--s-2);
	}
	.sp-act > :global(.btn) {
		width: auto;
		height: auto;
		padding-inline: var(--s-4);
		flex: none;
	}
	.sp-act > :global(.btn.xl) {
		flex: 1;
	}
	.dust {
		color: var(--dust);
	}
	.sp-dir {
		color: var(--bone);
		font: var(--t-ctx);
		text-transform: uppercase;
	}
	.sp-sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.sp-board {
		display: flex;
		align-items: stretch;
		justify-content: space-between;
		gap: var(--s-3);
		width: 100%;
		min-width: 0;
		position: relative;
	}
	.rj-num {
		/* Top of the board, just left of the rep column: never covers the column or the count */
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: calc(var(--rep-col) + var(--s-3));
		color: var(--dust);
		font: 800 48px/1 var(--f-num);
		white-space: nowrap;
		pointer-events: none;
		z-index: 2;
		animation:
			rj-fade var(--d-2) ease-out reverse both,
			rj-fade var(--d-2) ease-in 880ms forwards;
	}
	@keyframes rj-fade {
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rj-num {
			animation: none;
		}
	}
	.vt-counter {
		flex: none;
	}
	.adj {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-3);
		min-width: 0;
		width: 100%;
		margin-top: var(--s-3);
	}
	.adj .data {
		flex: 0 1 auto;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.adjb {
		flex: none;
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		color: var(--dust);
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
	}
	.adjb:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.data {
		font: var(--t-data);
	}
	.hint {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		font: var(--t-body);
		color: var(--dust);
	}
	.switch {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-2);
	}
	.giant {
		font: var(--t-giant);
		font-size: min(240px, 50cqi); /* k = 50, measured in VoiceCounter.svelte */
		font-variant-numeric: tabular-nums;
	}
	.veil {
		position: absolute;
		inset: 0;
		background: var(--posed);
		opacity: 0.7;
		pointer-events: none;
		z-index: 5;
		transition: opacity var(--d-4);
	}
</style>
