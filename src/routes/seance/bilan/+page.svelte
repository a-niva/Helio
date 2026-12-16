<script lang="ts">
	import { onMount } from 'svelte';
	import { fmtDateLong } from '$lib/ui/format';
	import { page } from '$app/state';
	import { goReplace } from '$lib/nav/back';
	import type { SessionFeeling } from '$lib/domain';
	import { Button, Chip, GhostDigits, RecordStamp } from '$lib/ui';
	import { celebrate, prefersReducedMotion, durationToken } from '$lib/ui/motion';
	import { STR } from '$lib/ui/strings.fr';
	import { findRecords, getSessionController, summarize } from '$lib/session';
	import { bilanView, countAt } from './view';

	const ctrl = getSessionController();

	let picked = $state<SessionFeeling | null>(null);
	let shown = $state(0);
	let stamped = $state(false);

	const session = $derived(ctrl.session);
	const summary = $derived(
		session ? summarize(session.sets, session.startedAt, ctrl.lastSet?.at ?? ctrl.nowMs) : null
	);
	const records = $derived(session ? findRecords(ctrl.events, session, ctrl.equipment) : []);
	const view = $derived(summary ? bilanView(records, summary.sets) : null);
	const date = $derived(fmtDateLong(ctrl.nowMs));
	const incomplete = $derived(!!session?.position);

	const FEELINGS: { id: SessionFeeling; text: string; testid: string }[] = [
		{ id: 'easy', text: STR['L-22'].easy, testid: 'feel-easy' },
		{ id: 'ok', text: STR['L-22'].ok, testid: 'feel-ok' },
		{ id: 'hard', text: STR['L-22'].hard, testid: 'feel-hard' }
	];

	let summaryAsked = false;

	$effect(() => {
		const phase = ctrl.phase;
		if (!ctrl.ready || ctrl.finishPending) return;
		// "Terminer la séance" from Aujourd'hui: ask for the summary of the interrupted session.
		if (!summaryAsked && page.url.searchParams.has('finir') && ctrl.session) {
			summaryAsked = true;
			ctrl.finishFromAway();
			return;
		}
		if (phase === 'summary') return;
		void goReplace(ctrl.justFinished ? '/aujourdhui' : '/seance');
	});

	// Feeling chips only select; "Terminer" commits the chosen feeling (or none).
	function toggle(f: SessionFeeling) {
		if (ctrl.finishPending) return;
		picked = picked === f ? null : f;
	}

	function finish() {
		if (ctrl.finishPending) return;
		void ctrl.finishWithFeeling(picked);
	}

	/** Record day: the big number counts 0 -> N in 600 ms, then the stamp lands. */
	function countUp(node: HTMLElement, n: number) {
		if (prefersReducedMotion()) {
			shown = n;
			stamped = true;
			return;
		}
		const total = durationToken('--d-5', 600);
		const t0 = performance.now();
		let raf = 0;
		let celebration: ReturnType<typeof celebrate> | undefined;
		const tick = (now: number) => {
			shown = countAt(n, now - t0, total);
			if (now - t0 < total) {
				raf = requestAnimationFrame(tick);
				return;
			}
			stamped = true;
			celebration = celebrate(node, 'record');
		};
		raf = requestAnimationFrame(tick);
		return {
			destroy() {
				cancelAnimationFrame(raf);
				celebration?.destroy();
			}
		};
	}

	// Lets the (layout-level) undo toast take --slab-2 on this screen only.
	onMount(() => {
		document.body.classList.add('bilan-on');
		return () => document.body.classList.remove('bilan-on');
	});
</script>

{#if session && summary && view}
	<div class="scroll" data-testid="bilan" data-variant={view.variant}>
		<div class="label bl-top">{session.plan.name} · {date}</div>
		<h1 class="title bl-title" data-testid="bilan-title">{view.title}</h1>

		<div class="bl-kpi" data-testid="kpi">
			{#if view.variant === 'record'}
				<div class="bl-big bl-pr" use:countUp={view.big}>
					<GhostDigits text={String(shown)} cells={2} />
				</div>
				<div class="bl-side">
					{#if stamped}<RecordStamp label={view.big > 1 ? 'Records' : 'Record'} />{/if}
					<div class="label">{view.big > 1 ? 'records' : 'record'}</div>
				</div>
			{:else}
				<div class="bl-big bl-bone">
					<GhostDigits text={String(view.big)} cells={2} />
				</div>
				<div class="bl-side"><div class="label">{view.big > 1 ? 'séries' : 'série'}</div></div>
			{/if}
		</div>

		<p class="label bl-meta" data-testid="bilan-meta">
			{#if view.variant === 'record'}{summary.durationMin}&nbsp;min · {summary.sets}&nbsp;{summary.sets >
				1
					? 'séries'
					: 'série'}{:else}{summary.durationMin}&nbsp;min{/if}
		</p>

		{#each view.records as r (r.exerciseId)}
			<div class="bl-rec" data-testid="record">
				<b class="bl-rec-name">{r.name}</b>
				<span class="bl-rec-val">{r.text}</span>
				<span class="data dust bl-rec-before">{r.before}</span>
			</div>
		{/each}

		{#if incomplete}
			<button type="button" class="bl-back" onclick={() => ctrl.leaveSummary()}>
				Reprendre la séance
			</button>
		{/if}
	</div>
	<div class="dock">
		<div class="label">{STR['L-22'].question}</div>
		<div class="bl-chips" role="group" aria-label={STR['L-22'].question}>
			{#each FEELINGS as f (f.id)}
				<Chip
					text
					role="button"
					selected={picked === f.id}
					testid={f.testid}
					label={f.text}
					onclick={() => toggle(f.id)}
				>
					{f.text}
				</Chip>
			{/each}
		</div>
		<Button testid="bilan-finish" onclick={finish}>{STR['L-22'].skip}</Button>
	</div>
{/if}

<style>
	.bl-top {
		padding-top: var(--s-4);
	}
	.bl-title {
		margin-top: var(--s-2);
	}
	.bl-kpi {
		display: flex;
		align-items: flex-end;
		gap: var(--s-4);
		margin-top: var(--s-4);
	}
	/* Giant, but sized for one or two digits next to their label rather than full width */
	.bl-big {
		font: var(--t-giant);
		font-size: 176px;
		font-variant-numeric: tabular-nums;
	}
	.bl-pr {
		color: var(--pr);
	}
	.bl-bone {
		color: var(--bone);
	}
	.bl-side {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--s-2);
		padding-bottom: var(--s-3);
	}
	.bl-meta {
		margin-top: var(--s-2);
	}
	.bl-rec {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		column-gap: var(--s-3);
		padding: var(--s-3) 0;
		border-top: 1px solid var(--line);
	}
	.bl-rec:first-of-type {
		margin-top: var(--s-5);
	}
	.bl-rec-name {
		font: 600 17px var(--f-txt);
	}
	.bl-rec-val {
		font: var(--t-h2);
		color: var(--pr);
	}
	.bl-rec-before {
		grid-column: 1 / -1;
	}
	.bl-chips {
		display: flex;
		gap: var(--s-2);
	}
	/* Secondary action: outlined, like the other secondary buttons (vision 6A) */
	.bl-back {
		margin-top: var(--s-5);
		min-height: var(--hit-session);
		padding: 0 var(--s-4);
		align-self: flex-start;
		border: var(--b-2, 2px) solid var(--line);
		border-radius: var(--r-1);
		color: var(--bone);
		font: var(--t-small);
		font-weight: 600;
	}
	.bl-back:focus-visible {
		outline: 3px solid var(--bone);
		outline-offset: 2px;
	}
	/* Undo toast of this screen: --slab-2 instead of bone. */
	:global(body.bilan-on .toast) {
		background: var(--slab-2);
		color: var(--bone);
	}
	:global(body.bilan-on .toast button) {
		color: var(--bone);
	}
	:global(body.bilan-on .toast button:focus-visible) {
		outline-color: var(--bone);
	}
	:global(body.bilan-on .toast .bar) {
		background: var(--bone);
	}
</style>
