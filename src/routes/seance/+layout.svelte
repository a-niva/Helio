<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Banner, Button, Sheet, UndoToast } from '$lib/ui';
	import { VT_NAMES } from '$lib/ui/motion';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';
	import CorrectionSheet from './CorrectionSheet.svelte';
	import PauseSheet from './PauseSheet.svelte';
	import PlanSheet from './PlanSheet.svelte';
	import MicPreprompt from './posee/MicPreprompt.svelte';
	import { getHandsFree } from './posee/live.svelte';
	import { isRecordSet } from './seance-view';

	let { children } = $props();

	const ctrl = getSessionController();
	const hf = getHandsFree();
	hf.connect();

	onMount(() => {
		void ctrl.attach();
		void hf.init();
		const onVisibility = () => (document.hidden ? ctrl.noteHidden() : ctrl.noteVisible());
		document.addEventListener('visibilitychange', onVisibility);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			ctrl.detach();
			hf.destroy();
		};
	});

	// Festive stamp on the « set logged » banner; a record gets the red one (vision v4 §6).
	const stamp = $derived.by(() => {
		if (ctrl.notice?.kind !== 'set') return undefined;
		const s = ctrl.session;
		return s && isRecordSet(ctrl.events, s, ctrl.lastSet, ctrl.equipment) ? 'record' : 'set';
	});

	function toastClick(e: MouseEvent) {
		// A tap on the message (not on "Annuler") opens the correction of the set just logged.
		if (ctrl.notice?.kind !== 'set' || !ctrl.canCorrect) return;
		if ((e.target as HTMLElement).closest('button')) return;
		ctrl.correctionOpen = true;
	}
</script>

<svelte:head><title>Helio — séance</title></svelte:head>

<div class="seance" style:--vt-session-header={VT_NAMES.sessionHeader}>
	{#if ctrl.ready && hf.ready}
		{#if hf.promptDue}
			<MicPreprompt />
		{:else}
			{@render children()}
		{/if}
	{/if}

	<!-- the stale "set logged" toast stays off the bilan; only its own finish-undo notice shows there -->
	{#if ctrl.notice && (ctrl.notice.kind === 'finish' || !page.url.pathname.endsWith('/bilan'))}
		{#key ctrl.notice.id}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="toast-hit" onclick={toastClick}>
				<UndoToast
					message={ctrl.notice.message}
					variant={hf.posed && ctrl.notice.kind === 'set' ? 'posed' : 'default'}
					{stamp}
					duration={5000}
					onundo={() => void ctrl.undoNotice()}
					onexpire={() => ctrl.dismissNotice(ctrl.notice?.id)}
				/>
			</div>
		{/key}
	{/if}
	{#if ctrl.session && !ctrl.screenAwake}
		<!-- informative only: never steals a tap from the session controls -->
		<div class="awake-warn">
			<Banner variant="warning" testid="screen-awake-warn">
				{STR['L-31']}
			</Banner>
		</div>
	{/if}
	<CorrectionSheet />
	<PauseSheet />
	<PlanSheet />

	<Sheet
		bind:open={() => ctrl.resumePrompt, (v) => !v && ctrl.resumeFromAway()}
		label={STR['L-18'].text}
	>
		<div data-testid="resume-prompt">
			<p class="prompt">{STR['L-18'].text}</p>
			<div class="stack">
				<Button size="xl" testid="resume-continue" onclick={() => ctrl.resumeFromAway()}>
					{STR['L-18'].resume}
				</Button>
				<Button variant="ghost" testid="resume-finish" onclick={() => ctrl.finishFromAway()}>
					{STR['L-18'].finish}
				</Button>
			</div>
		</div>
	</Sheet>

	{#if ctrl.restEndSignal > 0}
		{#key ctrl.restEndSignal}
			<div class="veil" aria-hidden="true" data-testid="rest-veil"></div>
		{/key}
	{/if}
</div>

<style>
	/* The header keeps its place across a route change (one header per screen). */
	.seance :global(.shead) {
		view-transition-name: var(--vt-session-header);
	}
	.seance {
		--why-hit: var(--hit-session);
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		height: 100dvh;
		max-width: 480px;
		margin: 0 auto;
		position: relative;
		overflow: hidden;
		background: var(--floor);
		/* the header sits under the system status bar */
		padding-top: env(safe-area-inset-top, 0px);
	}
	.seance :global(.scroll) {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
		padding: 0 var(--pad) var(--s-3);
	}
	.seance :global(.scroll::-webkit-scrollbar) {
		display: none;
	}
	.seance :global(.dock) {
		flex: none;
		padding: var(--s-3) var(--pad) calc(var(--s-5) + env(safe-area-inset-bottom, 0px));
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.seance :global(.dust) {
		color: var(--dust);
	}
	.seance :global(.coach) {
		color: var(--coach);
	}
	.seance :global(.label) {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.seance :global(.data) {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
	}
	.seance :global(.title) {
		font: var(--t-h1);
		text-transform: uppercase;
	}
	.awake-warn {
		position: absolute;
		left: var(--pad);
		right: var(--pad);
		top: calc(env(safe-area-inset-top, 0px) + var(--s-8, 64px));
		z-index: 30;
		pointer-events: none;
	}
	.prompt {
		font: var(--t-body);
		margin-bottom: var(--s-4);
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.veil {
		position: absolute;
		inset: 0;
		background: var(--bone);
		pointer-events: none;
		z-index: 40;
		animation: veil var(--d-3) var(--e-out) forwards;
	}
	@keyframes veil {
		from {
			opacity: 0.08;
		}
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.veil {
			display: none;
		}
	}
</style>
