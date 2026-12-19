<script lang="ts">
	import { Button, ListRow, Sheet, TextAction, Zone, scrollFade } from '$lib/ui';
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

	const STATUS_ICON = {
		done: 'done',
		current: 'start',
		todo: 'timer',
		skipped: 'close'
	} as const;

	function sub(r: PlanRow): string {
		if (r.status === 'current') return `En cours · ${r.detail}`;
		if (r.status === 'done')
			return `Fait · ${r.setCount}\u00a0${r.setCount > 1 ? 'séries' : 'série'}`;
		if (r.status === 'skipped') return 'Passé';
		return r.detail;
	}
</script>

<Sheet bind:open={ctrl.planOpen} detent="full" column label="La séance" title="La séance">
	<div class="ps-root" data-testid="plan-sheet">
		<div class="ps-list" use:scrollFade={{ axis: 'y' }}>
			{#each SECTIONS as sec (sec.key)}
				{@const rows = groups[sec.key]}
				{#if rows.length > 0}
					<Zone label={sec.title} testid={`plan-${sec.key}`}>
						{#each rows as r (r.blockId)}
							<div class="ps-line {r.status}" data-testid="plan-row">
								{#if r.canGo}
									<ListRow
										wrap
										icon={STATUS_ICON[r.status]}
										title={r.name}
										sub={sub(r)}
										chevron={false}
										label={`Y aller ${r.name}`}
										onclick={() => go(r)}
									/>
								{:else}
									<ListRow wrap icon={STATUS_ICON[r.status]} title={r.name} sub={sub(r)} />
								{/if}
								{#if r.status === 'todo' || r.status === 'current'}
									<TextAction
										align="end"
										label="Passer"
										ariaLabel={`Passer ${r.name}`}
										onclick={() => void ctrl.skipExercise(null, r.blockId)}
									/>
								{:else if r.status === 'skipped'}
									<TextAction
										align="end"
										label="Reprendre"
										ariaLabel={`Reprendre ${r.name}`}
										onclick={() => void ctrl.resumeExercise(r.blockId)}
									/>
								{/if}
							</div>
						{/each}
					</Zone>
				{/if}
			{/each}
		</div>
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
	.ps-root {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.ps-list {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.ps-more {
		flex: none;
		margin-top: var(--s-3);
		display: flex;
		justify-content: center;
	}
</style>
