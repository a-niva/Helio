<script lang="ts" module>
	/** done = full; current = outlined + pulse; todo = faint; skipped = struck through. */
	export type RailStatus = 'done' | 'current' | 'todo' | 'skipped';
</script>

<script lang="ts">
	let {
		groups,
		label = 'Séries de la séance',
		open = false
	}: {
		/** One array per exercise, one status per set of the whole session. */
		groups: RailStatus[][];
		label?: string;
		/** Free session with no block waiting: ends the rail on a dashed segment (« suite à choisir »). */
		open?: boolean;
	} = $props();

	const total = $derived(groups.reduce((n, g) => n + g.length, 0));
	const done = $derived(groups.flat().filter((s) => s === 'done').length);
</script>

<div
	class="rail"
	role="group"
	aria-label={`${label} : ${done} sur ${total}`}
	data-testid="session-rail"
>
	{#each groups as g, gi (gi)}
		<span class="g">
			{#each g as s, i (i)}
				<i
					class={s}
					data-testid="rail-segment"
					data-status={s}
					aria-current={s === 'current' ? 'step' : undefined}
				></i>
			{/each}
		</span>
	{/each}
	{#if open}
		<span class="g">
			<i class="open" data-testid="rail-open" role="img" aria-label="suite à choisir"></i>
		</span>
	{/if}
</div>

<style>
	.rail {
		flex: 1;
		min-width: 0;
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.g {
		display: flex;
		gap: 2px;
		flex: 1;
	}
	i {
		flex: 1;
		height: 8px;
		background: var(--line);
	}
	i.done {
		background: var(--bone);
	}
	i.current {
		background: none;
		outline: 2px solid var(--current);
		outline-offset: -2px;
		animation: m-now 1.6s var(--e-inout) infinite alternate;
	}
	i.open {
		background: none;
		border: 2px dashed var(--line);
	}
	i.skipped {
		background: linear-gradient(var(--dust), var(--dust)) center / 100% 2px no-repeat var(--line);
		opacity: 0.6;
	}
	@media (prefers-reduced-motion: reduce) {
		i.current {
			animation: none;
		}
	}
</style>
