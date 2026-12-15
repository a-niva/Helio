<script lang="ts">
	import { Button, Sheet } from '$lib/ui';
	import { getSessionController, planGroups, type PlanRow } from '$lib/session';

	const ctrl = getSessionController();

	const groups = $derived(
		ctrl.session
			? planGroups(ctrl.session, ctrl.equipment)
			: { done: [], current: [], todo: [], skipped: [] }
	);

	const SECTIONS = [
		{ key: 'done', title: 'Fait' },
		{ key: 'current', title: 'En cours' },
		{ key: 'todo', title: 'À venir' },
		{ key: 'skipped', title: 'Passé' }
	] as const;

	function go(row: PlanRow) {
		void ctrl.goToBlock(row.blockId).then(() => (ctrl.planOpen = false));
	}
</script>

<Sheet bind:open={ctrl.planOpen} label="La séance" title="La séance">
	<div data-testid="plan-sheet">
		{#each SECTIONS as sec (sec.key)}
			{@const rows = groups[sec.key]}
			{#if rows.length > 0}
				<div class="label sec" data-testid={`plan-${sec.key}`}>{sec.title}</div>
				<ul>
					{#each rows as r (r.blockId)}
						<li class={r.status} data-testid="plan-row">
							<div class="txt">
								<b class="name">{r.name}</b>
								{#if r.detail}<span class="sub">{r.detail}</span>{/if}
							</div>
							{#if r.canGo}
								<button type="button" class="act" onclick={() => go(r)}>Y aller</button>
							{/if}
							{#if r.status === 'todo' || r.status === 'current'}
								<button
									type="button"
									class="act"
									aria-label={`Passer ${r.name}`}
									onclick={() => void ctrl.skipExercise(null, r.blockId)}
								>
									Passer
								</button>
							{:else if r.status === 'skipped'}
								<button
									type="button"
									class="act"
									aria-label={`Reprendre ${r.name}`}
									onclick={() => void ctrl.resumeExercise(r.blockId)}
								>
									Reprendre
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		{/each}
		<div class="more">
			<Button variant="ghost" testid="plan-bonus" onclick={() => void ctrl.addBonusSet()}>
				+ Série bonus
			</Button>
		</div>
	</div>
</Sheet>

<style>
	.sec {
		margin-top: var(--s-4);
		color: var(--dust-on-slab);
	}
	ul {
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		min-height: var(--hit-session);
		border-bottom: 1px solid var(--line);
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.name {
		font: var(--t-body);
		font-weight: 700;
	}
	.sub {
		font: var(--t-small);
		color: var(--dust-on-slab);
	}
	li.skipped .name {
		text-decoration: line-through;
		opacity: 0.6;
	}
	li.current .name {
		color: var(--current);
	}
	.act {
		min-width: var(--hit-session);
		min-height: var(--hit-session);
		padding: 0 var(--s-2);
		font: 800 18px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: underline;
		text-underline-offset: var(--s-1);
	}
	.act:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	.more {
		margin-top: var(--s-4);
	}
</style>
