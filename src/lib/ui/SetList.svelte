<script lang="ts" module>
	export interface SetRow {
		text: string;
		note?: string;
		status: 'done' | 'active' | 'todo';
	}
</script>

<script lang="ts">
	let { sets, label = 'Séries' }: { sets: SetRow[]; label?: string } = $props();
</script>

<ol class="sets" aria-label={label}>
	{#each sets as s, i (i)}
		<li class={s.status} aria-current={s.status === 'active' ? 'step' : undefined}>
			<span class="n">S{i + 1}</span>
			<span class="t">{s.status === 'active' ? 'en cours' : s.text}</span>
			<span class="r">
				{#if s.status !== 'active'}{s.note ?? ''}{#if s.status === 'done'}<b aria-label="faite">
							✓
						</b>{/if}{/if}
			</span>
		</li>
	{/each}
</ol>

<style>
	.sets {
		list-style: none;
		font: 500 15px var(--f-mono);
	}
	li {
		display: grid;
		grid-template-columns: 34px 1fr auto;
		align-items: center;
		height: 38px;
		border-bottom: 1px solid var(--line);
	}
	.r {
		text-align: right;
	}
	.done {
		color: var(--mute);
	}
	.todo {
		color: var(--dust);
	}
	.active {
		background: var(--plate);
		color: var(--floor);
		font-weight: 700;
		padding: 0 8px;
		grid-template-columns: 26px 1fr auto;
	}
	b {
		font-weight: 700;
		margin-left: 6px;
	}
</style>
