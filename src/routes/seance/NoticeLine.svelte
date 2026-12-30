<!--
	The one-line confirmation of what the session just did (set logged, exercise skipped, pending
	finish / abandon). It is part of the screen's layout: its height never changes, with or without
	text or action, so nothing moves when it fills, changes or empties. « Annuler » while an undo is
	possible, then « Corriger » (the correction sheet) while a set can still be patched.
-->
<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import { Icon, TextAction } from '$lib/ui';
	import { fmt, STR } from '$lib/ui/strings.fr';
	import type { SetResultExt } from '$lib/domain/ext-l6';
	import { formatResult, getSessionController } from '$lib/session';

	let {
		posed = false,
		persist = false
	}: {
		posed?: boolean;
		/** Keep the last set on the line for the whole rest, not only during the correction window. */
		persist?: boolean;
	} = $props();

	const ctrl = getSessionController();
	const registry = getContext<{ lines: number } | undefined>('notice-lines');

	onMount(() => {
		if (registry) registry.lines += 1;
		return () => {
			if (registry) registry.lines -= 1;
		};
	});

	const last = $derived(ctrl.lastSet);
	const twoSides = $derived(!!(last?.result as SetResultExt | undefined)?.sides);
	const other = $derived(ctrl.notice && ctrl.notice.kind !== 'set' ? ctrl.notice : null);
	const showSet = $derived(!other && !!last && (persist || ctrl.canCorrect || !!ctrl.notice));

	const text = $derived(
		other
			? other.message
			: showSet && last
				? fmt(STR.REST.line, {
						set: ctrl.setsDone.filter((x) => x.exerciseId === last.exerciseId).length,
						result: formatResult(last.result, ctrl.equipment)
					})
				: ''
	);
	const action = $derived<'undo' | 'fix' | null>(
		other
			? 'undo'
			: !showSet
				? null
				: ctrl.canUndo
					? 'undo'
					: ctrl.canCorrect && !twoSides
						? 'fix'
						: null
	);
</script>

<div class="nl" class:posed role="status" data-testid="notice-line">
	<span class="msg" data-testid="notice-text">
		{#key text}
			<span class="fade">
				{#if text}<Icon name="check" size={posed ? 28 : 20} />{text}{/if}
			</span>
		{/key}
	</span>
	{#if action === 'undo'}
		<TextAction
			label={STR.REST.undo}
			align="end"
			testid="notice-undo"
			onclick={() => void (other ? ctrl.undoNotice() : ctrl.undo())}
		/>
	{:else if action === 'fix'}
		<TextAction
			label={STR.REST.fix}
			align="end"
			testid="notice-fix"
			onclick={() => (ctrl.correctionOpen = true)}
		/>
	{/if}
</div>

<style>
	.nl {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
		height: var(--hit-session);
		font: var(--t-small);
		color: var(--bone);
	}
	.nl.posed {
		/* two lines when the result is long: grows instead of touching the edge */
		height: auto;
		min-height: var(--s-8);
		padding: 0 var(--pad) var(--s-2);
		font: var(--t-h2);
	}
	.msg {
		min-width: 0;
		flex: 1;
		overflow: hidden;
	}
	.fade {
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
		max-width: 100%;
		/* wraps rather than cutting the result: the result itself only holds non-breaking spaces */
		line-height: 1.15;
		animation: nl-in var(--d-2) var(--e-out);
	}
	@keyframes nl-in {
		from {
			opacity: 0;
		}
	}
	.nl :global(.ta-root) {
		flex: none;
		justify-content: flex-end;
	}
	.nl.posed :global(.ta-root) {
		font-size: 20px;
	}
	@media (prefers-reduced-motion: reduce) {
		.fade {
			animation: none;
		}
	}
</style>
