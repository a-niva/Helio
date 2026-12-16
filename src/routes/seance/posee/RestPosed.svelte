<script lang="ts">
	import { HoldToConfirm, PosedLayout, RestRing } from '$lib/ui';
	import { STR, fmt } from '$lib/ui/strings.fr';
	import { formatPlanned, getSessionController } from '$lib/session';
	import SessionHeader from '../SessionHeader.svelte';
	import VoiceBanner from './VoiceBanner.svelte';
	import VoiceFooter from './VoiceFooter.svelte';
	import { getHandsFree } from './live.svelte';

	const ctrl = getSessionController();
	const hf = getHandsFree();

	const cur = $derived(ctrl.current);
	const last = $derived(ctrl.lastSet);
	const iso = $derived(last?.result.mode === 'isometric');
	const showCorrection = $derived(ctrl.canCorrect && !!last && !iso);
	const lastReps = $derived(last?.result.reps ?? 0);
</script>

{#if cur}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="fill" data-testid="rest-posed" onpointerdown={() => hf.noteTap()}>
		<HoldToConfirm
			exclude="button"
			disabledUntil={hf.lockedUntil}
			label="Passer le repos"
			onconfirm={() => void ctrl.skipRest()}
		>
			<PosedLayout hazard={false}>
				{#snippet header()}
					<SessionHeader posed />
					<VoiceBanner />
				{/snippet}
				{#snippet context()}
					<span class="name">{cur.name}</span>
					<span class="set" data-testid="posed-next-set">
						série {cur.setIndex + 1}<span class="dust">/{cur.setCount}</span>
					</span>
				{/snippet}
				{#snippet main()}
					<RestRing remaining={ctrl.restRemainingS} total={ctrl.restTotalS} note={ctrl.restNote} />
					<div class="data next" data-testid="rest-next">
						Ensuite · <b class="coach">{formatPlanned(cur.planned, ctrl.equipment)}</b>
					</div>
					{#if showCorrection}
						<p class="data dust correction" data-testid="correction-hint">
							{fmt(STR['L-09'], { reps: lastReps })}
						</p>
					{/if}
				{/snippet}
				{#snippet footer()}
					<VoiceFooter hint={STR['L-10']} />
				{/snippet}
			</PosedLayout>
		</HoldToConfirm>
	</div>
{/if}

<style>
	.fill {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.fill > :global(.hold) {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		view-transition-name: exercise-title;
	}
	.set {
		flex: none;
		white-space: nowrap;
	}
	.dust {
		color: var(--dust);
	}
	.coach {
		color: var(--coach);
	}
	.data {
		font: var(--t-data);
	}
	.next {
		margin-top: var(--s-3);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	.correction {
		margin-top: var(--s-2);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
</style>
