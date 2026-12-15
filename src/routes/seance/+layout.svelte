<script lang="ts">
	import { onMount } from 'svelte';
	import { HazardBar, UndoToast } from '$lib/ui';
	import { getSessionController } from '$lib/session';
	import CorrectionSheet from './CorrectionSheet.svelte';

	let { children } = $props();

	const ctrl = getSessionController();

	onMount(() => {
		void ctrl.attach();
		return () => ctrl.detach();
	});

	function toastClick(e: MouseEvent) {
		// A tap on the message (not on "Annuler") opens the correction of the set just logged.
		if (ctrl.notice?.kind !== 'set' || !ctrl.canCorrect) return;
		if ((e.target as HTMLElement).closest('button')) return;
		ctrl.correctionOpen = true;
	}
</script>

<svelte:head><title>Helio — séance</title></svelte:head>

<div class="seance">
	<HazardBar />
	{#if ctrl.ready}
		{@render children()}
	{/if}

	{#if ctrl.notice}
		{#key ctrl.notice.id}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="toast-hit" onclick={toastClick}>
				<UndoToast
					message={ctrl.notice.message}
					duration={5000}
					onundo={() => void ctrl.undoNotice()}
					onexpire={() => ctrl.dismissNotice(ctrl.notice?.id)}
				/>
			</div>
		{/key}
	{/if}
	<CorrectionSheet />
</div>

<style>
	.seance {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		height: 100dvh;
		max-width: 480px;
		margin: 0 auto;
		position: relative;
		overflow: hidden;
		background: var(--floor);
	}
	.seance :global(.scroll) {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
		padding: 0 var(--pad) 12px;
	}
	.seance :global(.scroll::-webkit-scrollbar) {
		display: none;
	}
	.seance :global(.dock) {
		flex: none;
		padding: 12px var(--pad) 28px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.seance :global(.mono) {
		font-family: var(--f-mono);
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.seance :global(.dust) {
		color: var(--dust);
	}
	.seance :global(.mute) {
		color: var(--mute);
	}
	.seance :global(.coach) {
		color: var(--coach);
	}
	.seance :global(.plate) {
		color: var(--plate);
	}
	.seance :global(.label) {
		font: 500 11px/1.25 var(--f-mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--dust);
	}
	.seance :global(.title) {
		font-family: var(--f-display);
		font-weight: 900;
		text-transform: uppercase;
		line-height: 0.9;
	}
</style>
