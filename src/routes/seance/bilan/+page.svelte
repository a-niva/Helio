<script lang="ts">
	import { fmtDateLong } from '$lib/ui/format';
	import { page } from '$app/state';
	import { goReplace } from '$lib/nav/back';
	import type { SessionFeeling } from '$lib/domain';
	import {
		Button,
		Chip,
		GhostDigits,
		Icon,
		RecordStamp,
		SessionState,
		TextAction,
		type IconName
	} from '$lib/ui';
	import { celebrate, prefersReducedMotion, durationToken } from '$lib/ui/motion';
	import { STR } from '$lib/ui/strings.fr';
	import { findRecords, getSessionController, summarize } from '$lib/session';
	import { planComplete } from '$lib/session/view';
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
	const view = $derived(
		session && summary ? bilanView(records, summary.sets, planComplete(session)) : null
	);
	const date = $derived(fmtDateLong(ctrl.nowMs));
	const incomplete = $derived(!!session?.position);

	const FEELINGS: { id: SessionFeeling; text: string; testid: string; icon: IconName }[] = [
		{ id: 'easy', text: STR['L-22'].easy, testid: 'feel-easy', icon: 'mood-good' },
		{ id: 'ok', text: STR['L-22'].ok, testid: 'feel-ok', icon: 'done' },
		{ id: 'hard', text: STR['L-22'].hard, testid: 'feel-hard', icon: 'fire' }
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
</script>

{#if session && summary && view}
	<div class="scroll bl-scroll" data-testid="bilan" data-variant={view.variant}>
		<div class="bl-state"><SessionState state="summary" /></div>
		<div class="label">{session.plan.name} · {date}</div>
		<h1 class="title bl-title" data-testid="bilan-title">{view.title}</h1>

		<div class="bl-main">
			<div class="bl-kpi" data-testid="kpi">
				{#if view.variant === 'record'}
					<div class="bl-row">
						<div class="bl-big bl-pr" use:countUp={view.big}>
							<GhostDigits text={String(shown)} />
						</div>
						{#if stamped}<RecordStamp label={view.big > 1 ? 'Records' : 'Record'} />{/if}
					</div>
				{:else}
					<div class="bl-row">
						<div class="bl-big bl-bone">
							<GhostDigits text={String(view.big)} />
						</div>
					</div>
				{/if}
				<div class="bl-under">
					<span class="label">
						{#if view.variant === 'record'}{view.big > 1 ? 'records' : 'record'}{:else}{view.big > 1
								? 'séries'
								: 'série'}{/if}
					</span>
					<span class="bl-meta" data-testid="bilan-meta">
						{#if view.variant === 'record'}{summary.durationMin}&nbsp;min · {summary.sets}&nbsp;{summary.sets >
							1
								? 'séries'
								: 'série'}{:else}{summary.durationMin}&nbsp;min{/if}
					</span>
				</div>
			</div>

			{#each view.records as r (r.exerciseId)}
				<div class="bl-rec" data-testid="record">
					<b class="bl-rec-name"><Icon name="trophy" size={20} />{r.name}</b>
					<span class="bl-rec-val">{r.text}</span>
					<span class="data dust bl-rec-before">{r.before}</span>
				</div>
			{/each}

			{#if incomplete}
				<div class="bl-back">
					<TextAction label="Reprendre la séance" onclick={() => ctrl.leaveSummary()} />
				</div>
			{/if}
		</div>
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
					<span class="bl-feel"><Icon name={f.icon} size={24} />{f.text}</span>
				</Chip>
			{/each}
		</div>
		<Button testid="bilan-finish" onclick={finish}>{STR['L-22'].skip}</Button>
	</div>
{/if}

<style>
	.bl-scroll {
		display: flex;
		flex-direction: column;
	}
	/* same height as the session header, so the state word stays in place */
	.bl-state {
		flex: none;
		height: var(--hit-session);
		display: flex;
		align-items: center;
	}
	.bl-title {
		margin-top: var(--s-2);
	}
	/* R1: head / flexible body / foot. The figure and its labels are centred in what is left */
	.bl-main {
		margin-block: auto;
		padding-block: var(--s-4);
	}
	.bl-kpi {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
	}
	.bl-row {
		display: flex;
		align-items: flex-end;
		gap: var(--s-4);
	}
	/* Giant, but sized for one or two digits rather than full width */
	.bl-big {
		font: var(--t-giant);
		font-size: min(176px, 22dvh);
		font-variant-numeric: tabular-nums;
	}
	.bl-pr {
		color: var(--pr);
	}
	.bl-bone {
		color: var(--bone);
	}
	.bl-under {
		display: flex;
		align-items: baseline;
		gap: var(--s-3);
		margin-top: var(--s-2);
	}
	.bl-meta {
		font: var(--t-small);
		color: var(--dust);
	}
	.bl-rec {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		column-gap: var(--s-3);
		padding: var(--s-4) 0;
	}
	/* R2: a thin rule only between two records */
	.bl-rec + .bl-rec {
		background: var(--rule-full);
	}
	.bl-kpi + .bl-rec {
		margin-top: var(--s-5);
	}
	.bl-feel {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-1);
	}
	.bl-rec-name {
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
		color: var(--pr);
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
		gap: var(--s-3);
		margin-block: var(--s-2) var(--s-3);
	}
	.bl-back {
		margin-top: var(--s-4);
	}
</style>
