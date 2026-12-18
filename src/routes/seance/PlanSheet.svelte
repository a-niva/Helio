<script lang="ts">
	import { Button, ListRow, Sheet, Zone } from '$lib/ui';
	import { getSessionController, planGroups, type PlanRow } from '$lib/session';

	const ctrl = getSessionController();

	const groups = $derived(
		ctrl.session
			? planGroups(ctrl.session, ctrl.equipment)
			: { done: [], current: [], todo: [], skipped: [] }
	);

	// The current group has no zone label: its row carries the « En cours » tag.
	const SECTIONS = [
		{ key: 'done', title: 'Fait' },
		{ key: 'current', title: undefined },
		{ key: 'todo', title: 'À venir' },
		{ key: 'skipped', title: 'Passé' }
	] as const;

	function go(row: PlanRow) {
		void ctrl.goToBlock(row.blockId).then(() => (ctrl.planOpen = false));
	}

	function sub(r: PlanRow): string {
		if (r.status === 'done')
			return `Fait · ${r.setCount}\u00a0${r.setCount > 1 ? 'séries' : 'série'}`;
		if (r.status === 'skipped') return 'Passé';
		return r.detail;
	}
</script>

<Sheet bind:open={ctrl.planOpen} label="La séance" title="La séance">
	<div data-testid="plan-sheet">
		{#each SECTIONS as sec (sec.key)}
			{@const rows = groups[sec.key]}
			{#if rows.length > 0}
				<Zone label={sec.title} testid={`plan-${sec.key}`}>
					{#each rows as r (r.blockId)}
						<div class="ps-line {r.status}" data-testid="plan-row">
							{#if r.canGo}
								<ListRow
									title={r.name}
									sub={sub(r)}
									chevron={false}
									label={`Y aller ${r.name}`}
									onclick={() => go(r)}
								/>
							{:else if r.status === 'current'}
								<ListRow title={r.name} sub={sub(r)}>
									{#snippet trailing()}<span class="ps-tag">En cours</span>{/snippet}
								</ListRow>
							{:else}
								<ListRow title={r.name} sub={sub(r)} />
							{/if}
							{#if r.status === 'todo' || r.status === 'current'}
								<button
									type="button"
									class="ps-btn"
									aria-label={`Passer ${r.name}`}
									onclick={() => void ctrl.skipExercise(null, r.blockId)}
								>
									Passer
								</button>
							{:else if r.status === 'skipped'}
								<button
									type="button"
									class="ps-btn"
									aria-label={`Reprendre ${r.name}`}
									onclick={() => void ctrl.resumeExercise(r.blockId)}
								>
									Reprendre
								</button>
							{/if}
						</div>
					{/each}
				</Zone>
			{/if}
		{/each}
		<div class="ps-more">
			<Button variant="text" testid="plan-bonus" onclick={() => void ctrl.addBonusSet()}>
				+ Série bonus
			</Button>
		</div>
	</div>
</Sheet>

<style>
	.ps-line {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		border-bottom: 1px solid var(--line);
	}
	.ps-line :global(.lr) {
		flex: 1;
		width: auto;
		min-width: 0;
		min-height: var(--hit-session);
		border-bottom: 0;
	}
	.ps-line.skipped :global(.lr-title) {
		text-decoration: line-through;
		color: var(--dust-on-slab);
	}
	.ps-tag {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--current);
	}
	.ps-btn {
		flex: none;
		min-width: var(--hit-session);
		min-height: var(--hit-session);
		padding: 0 var(--s-3);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		color: var(--bone);
		font: 600 16px var(--f-txt);
	}
	.ps-btn:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.ps-more {
		margin-top: var(--s-4);
		display: flex;
		justify-content: center;
	}
</style>
