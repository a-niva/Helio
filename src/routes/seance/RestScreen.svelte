<script lang="ts">
	import { Button, RestRing } from '$lib/ui';
	import { formatPlanned, formatResult, getSessionController } from '$lib/session';
	import LoadingPanel from './LoadingPanel.svelte';
	import SessionHeader from './SessionHeader.svelte';

	const ctrl = getSessionController();

	const cur = $derived(ctrl.current);
	const last = $derived(ctrl.lastSet);
	const equipment = $derived(ctrl.equipment);
</script>

{#if cur}
	<SessionHeader />
	<div class="scroll">
		{#if last}
			<div class="done-row">
				<span class="mono">
					<span class="dust">Série faite</span>
					{formatResult(last.result, equipment)}
				</span>
				{#if ctrl.canCorrect}
					<button type="button" class="fix" onclick={() => (ctrl.correctionOpen = true)}>
						Corriger
					</button>
				{/if}
			</div>
		{/if}

		<div class="ring">
			<RestRing remaining={ctrl.restRemainingS} total={ctrl.restTotalS} note={ctrl.restNote} />
		</div>
		<div class="btns">
			<Button variant="ghost" onclick={() => void ctrl.extendRest(-15)}>−15 s</Button>
			<Button variant="ghost" onclick={() => void ctrl.extendRest(30)}>+30 s</Button>
			<div class="skip">
				<Button variant="ghost" onclick={() => void ctrl.skipRest()}>Passer</Button>
			</div>
		</div>
	</div>

	<div class="next">
		<div class="next-h">
			<span class="label">
				Ensuite · {cur.name} · série {cur.setIndex + 1}/{cur.setCount}
			</span>
			{#if cur.exercise?.unilateral}<span class="mono dust small">par côté</span>{/if}
		</div>
		<div class="next-v">
			<span class="nn">{formatPlanned(cur.planned, equipment)}</span>
		</div>
		{#if cur.planned.mode !== 'isometric'}
			<div class="next-f">
				<LoadingPanel
					{equipment}
					exercise={cur.exercise}
					from={last?.result.load ?? null}
					to={cur.planned.load}
				/>
			</div>
		{/if}
	</div>
{/if}

<style>
	.done-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: 56px;
		font-size: 13px;
	}
	.fix {
		min-width: 56px;
		height: 44px;
		padding: 0 14px;
		border: 2px solid var(--coach);
		color: var(--coach);
		border-radius: var(--r);
		font: 700 15px var(--f-display);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.fix:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.ring {
		width: 240px;
		margin: 16px auto 0;
	}
	.btns {
		display: flex;
		gap: 8px;
		margin-top: 20px;
	}
	.btns > :global(.btn) {
		flex: 1;
	}
	.skip {
		flex: 1.3;
	}
	.skip :global(.btn) {
		border-color: var(--bone);
	}
	.next {
		flex: none;
		background: var(--slab);
		border-top: 2px solid var(--line);
		padding: 10px var(--pad) 28px;
	}
	.next::before {
		content: '';
		display: block;
		width: 44px;
		height: 4px;
		background: var(--line);
		margin: 0 auto 14px;
	}
	.next-h {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.next-v {
		margin-top: 6px;
	}
	.nn {
		font: 800 42px/0.9 var(--f-display);
	}
	.next-f {
		margin-top: 8px;
	}
	.small {
		font-size: 12px;
	}
</style>
