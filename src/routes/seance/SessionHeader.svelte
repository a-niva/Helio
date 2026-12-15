<script lang="ts">
	import { Button, Sheet } from '$lib/ui';
	import { exerciseName, formatClock, getSessionController } from '$lib/session';

	const ctrl = getSessionController();

	let open = $state(false);

	const session = $derived(ctrl.session);
	const elapsed = $derived(session ? formatClock(ctrl.nowMs - session.startedAt) : '0:00');
	const position = $derived(
		ctrl.current ? ctrl.current.blockIndex + 1 : (session?.blocks.length ?? 0)
	);

	type Status = 'done' | 'current' | 'todo' | 'skipped';

	const rows = $derived(
		(session?.blocks ?? [])
			.map((b, i) => {
				const done = b.sets.length;
				const total = b.block.sets.length;
				const status: Status = b.skipped
					? 'skipped'
					: done >= total
						? 'done'
						: ctrl.current?.block.blockId === b.block.blockId
							? 'current'
							: 'todo';
				return {
					id: b.block.blockId,
					i,
					name: exerciseName(b.block.exerciseId),
					done,
					total,
					status
				};
			})
			// A skipped block that was resumed is shown through its copy.
			.filter(
				(r) =>
					r.status !== 'skipped' ||
					!(session?.blocks ?? []).some((b) => b.block.blockId.startsWith(`${r.id}+`))
			)
	);

	const STATUS_TEXT: Record<Status, string> = {
		done: 'fait',
		current: 'en cours',
		todo: 'à venir',
		skipped: 'passé'
	};

	function abandon() {
		open = false;
		void ctrl.abandon();
	}

	function endNow() {
		open = false;
		ctrl.requestSummary();
	}
</script>

<header class="hdr">
	<span class="mono timer" aria-label="Durée de la séance">{elapsed}</span>
	<button type="button" class="plan" aria-label="Plan de séance" onclick={() => (open = true)}>
		<span class="mono">{position}/{session?.blocks.length ?? 0}</span>
		<span class="dots" aria-hidden="true">≡</span>
	</button>
</header>

<Sheet bind:open label="Plan de séance">
	<div class="label">Plan de séance · {session?.plan.name}</div>
	<ul class="plan-list">
		{#each rows as r (r.id)}
			<li class={r.status}>
				<span class="name">{r.name}</span>
				<span class="mono dust">{r.done}/{r.total} · {STATUS_TEXT[r.status]}</span>
				{#if r.status === 'todo' || r.status === 'current'}
					<button
						type="button"
						class="act"
						aria-label={`Passer ${r.name}`}
						onclick={() => void ctrl.skipExercise(null, r.id)}
					>
						Passer
					</button>
				{:else if r.status === 'skipped'}
					<button
						type="button"
						class="act"
						aria-label={`Reprendre ${r.name}`}
						onclick={() => void ctrl.resumeExercise(r.id)}
					>
						Reprendre
					</button>
				{/if}
			</li>
		{/each}
	</ul>
	<div class="sheet-actions">
		<Button variant="ghost" onclick={endNow}>Terminer maintenant</Button>
		<Button variant="ghost" onclick={abandon}>Abandonner la séance</Button>
	</div>
</Sheet>

<style>
	.hdr {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 52px;
		padding: 0 var(--pad);
		flex: none;
	}
	.timer {
		font-size: 17px;
	}
	.plan {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 56px;
		height: 48px;
		padding: 0 12px;
		background: var(--slab-2);
		border-radius: var(--r);
		border-bottom: 3px solid var(--edge-step);
		font-size: 13px;
	}
	.plan:focus-visible,
	.act:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.dots {
		font-size: 20px;
		line-height: 1;
	}
	.plan-list {
		list-style: none;
		margin: 12px 0 20px;
	}
	.plan-list li {
		display: grid;
		grid-template-columns: 1fr auto auto;
		align-items: center;
		gap: 12px;
		min-height: 56px;
		border-bottom: 1px solid var(--line);
	}
	.name {
		font-weight: 600;
	}
	li.done .name,
	li.skipped .name {
		color: var(--mute);
	}
	li.current .name {
		color: var(--plate);
	}
	.mono {
		font-size: 12px;
	}
	.act {
		min-width: 56px;
		height: 44px;
		padding: 0 12px;
		border: 2px solid var(--line);
		border-radius: var(--r);
		font: 700 14px var(--f-display);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.sheet-actions {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
