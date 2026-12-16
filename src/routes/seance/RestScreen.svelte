<script lang="ts">
	import { Button, Icon, RestRing, RirPills } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';
	import type { SetResultExt } from '$lib/domain/ext-l6';
	import { formatPlanned, getSessionController, loadingAdvice } from '$lib/session';
	import LoadingPanel from './LoadingPanel.svelte';
	import SessionHeader from './SessionHeader.svelte';
	import TransitionScreen from './TransitionScreen.svelte';
	import RestPosed from './posee/RestPosed.svelte';
	import { getHandsFree } from './posee/live.svelte';

	const ctrl = getSessionController();
	const hf = getHandsFree();

	const cur = $derived(ctrl.current);
	const last = $derived(ctrl.lastSet);
	const equipment = $derived(ctrl.equipment);
	const iso = $derived(last?.result.mode === 'isometric');
	const twoSides = $derived(!!(last?.result as SetResultExt | undefined)?.sides);
	const canFix = $derived(ctrl.canCorrect && !!last && !twoSides);
	const lastPlanned = $derived(
		ctrl.session?.blocks.find((b) => b.block.blockId === last?.blockId)?.block.sets[
			last?.setIndex ?? 0
		]
	);
	const showRir = $derived.by(() => {
		const ask = ctrl.settings.coach.askRir;
		if (ask === 'never' || !lastPlanned) return false;
		if (ask === 'always') return true;
		return lastPlanned.mode === 'load_reps' && lastPlanned.load.kind !== 'none';
	});
	const advice = $derived(
		cur ? loadingAdvice(equipment, cur.exercise, last?.result.load ?? null, cur.planned.load) : null
	);

	function fix(delta: number) {
		if (!last) return;
		void (iso
			? ctrl.correct({ holdS: Math.max(0, (last.result.holdS ?? 0) + delta) })
			: ctrl.correct({ reps: Math.max(0, (last.result.reps ?? 0) + delta) }));
	}
</script>

{#if cur && hf.posed}
	<RestPosed />
{:else if cur}
	<SessionHeader />
	{#if ctrl.inTransition}
		<TransitionScreen />
	{:else}
		<div class="scroll" data-testid="rest-hand">
			{#if canFix && last}
				<div class="fix" data-testid="rest-fix">
					<span class="data grow">
						Série {last.setIndex + 1} ·
						<b data-testid="rest-fix-value">
							{iso ? `${last.result.holdS ?? 0}\u00a0s` : `${last.result.reps ?? 0}\u00a0reps`}
						</b>
					</span>
					<button
						type="button"
						class="sq"
						data-testid="rest-fix-minus"
						aria-label={iso ? 'Moins une seconde' : 'Moins une répétition'}
						onclick={() => fix(-1)}
					>
						<Icon name="minus" />
					</button>
					<button
						type="button"
						class="sq"
						data-testid="rest-fix-plus"
						aria-label={iso ? 'Plus une seconde' : 'Plus une répétition'}
						onclick={() => fix(1)}
					>
						<Icon name="plus" />
					</button>
				</div>
			{:else}
				<div class="fix gap"></div>
			{/if}

			<div class="ring">
				<RestRing remaining={ctrl.restRemainingS} total={ctrl.restTotalS} note={ctrl.restNote} />
			</div>

			<div class="next data" data-testid="rest-next">
				Ensuite · série {cur.setIndex + 1}&nbsp;:
				<b class="coach">{formatPlanned(cur.planned, equipment)}</b>
				{#if cur.exercise?.unilateral}<span class="dust"> par côté</span>{/if}
			</div>

			{#if showRir}
				<div class="label sect">
					{STR['L-11']} <span class="opt">· facultatif</span>
				</div>
				<div class="rir">
					<RirPills
						value={last?.result.rir ?? null}
						suggested={lastPlanned?.rirTarget ?? null}
						onchange={(v) => void ctrl.setLastRir(v)}
					/>
				</div>
			{/if}

			{#if advice}
				<div class="loading-row">
					<span class="small grow">Charge · série {cur.setIndex + 1}</span>
					{#if advice.same && advice.headline}<span class="label">{advice.headline}</span>{/if}
				</div>
				{#if !advice.same}
					<LoadingPanel
						{equipment}
						exercise={cur.exercise}
						from={last?.result.load ?? null}
						to={cur.planned.load}
					/>
				{/if}
			{/if}
		</div>

		<div class="dock row">
			<Button variant="ghost" testid="rest-minus" onclick={() => void ctrl.extendRest(-15)}>
				−15&nbsp;s
			</Button>
			<Button variant="ghost" testid="rest-plus" onclick={() => void ctrl.extendRest(30)}>
				+30&nbsp;s
			</Button>
			<div class="skip">
				<Button variant="solid" testid="rest-skip" onclick={() => void ctrl.skipRest()}>
					Passer
				</Button>
			</div>
		</div>
	{/if}
{/if}

<style>
	.fix {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		min-height: var(--hit-session);
		margin-top: var(--s-2);
	}
	.grow {
		flex: 1;
	}
	.sq {
		width: var(--hit-session);
		height: var(--hit-session);
		display: grid;
		place-items: center;
		border: 2px solid var(--line);
		border-radius: var(--r-2);
	}
	.sq:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.ring {
		width: 240px;
		margin: var(--s-3) auto 0;
		view-transition-name: timer;
	}
	.next {
		text-align: center;
		margin-top: var(--s-3);
	}
	.sect {
		margin-top: var(--s-5);
	}
	.opt {
		text-transform: none;
	}
	.rir {
		margin-top: var(--s-2);
	}
	.loading-row {
		display: flex;
		align-items: center;
		margin-top: var(--s-4);
		min-height: var(--hit-session);
		border-top: 1px solid var(--line);
	}
	.small {
		font: var(--t-small);
	}
	.dock.row {
		flex-direction: row;
	}
	.dock.row > :global(.btn) {
		flex: 1;
	}
	.skip {
		flex: 1.4;
	}
</style>
