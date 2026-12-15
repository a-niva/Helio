<script lang="ts" module>
	export interface SetRow {
		text: string;
		note?: string;
		status: 'done' | 'active' | 'todo';
	}
</script>

<script lang="ts">
	import Icon from './Icon.svelte';

	let { sets, label = 'Séries' }: { sets: SetRow[]; label?: string } = $props();
</script>

<ol class="sets" aria-label={label}>
	{#each sets as s, i (i)}
		<li class={s.status} aria-current={s.status === 'active' ? 'step' : undefined}>
			<span class="n">S{i + 1}</span>
			<span class="t">{s.status === 'active' ? 'en cours' : s.text}</span>
			<span class="r">
				{#if s.status !== 'active'}{s.note ?? ''}{#if s.status === 'done'}<b aria-label="faite">
							<Icon name="check" size={16} />
						</b>{/if}{/if}
			</span>
		</li>
	{/each}
</ol>

<style>
	.sets {
		list-style: none;
		font: var(--t-data);
	}
	li {
		display: grid;
		grid-template-columns: 40px 1fr auto;
		align-items: center;
		min-height: var(--hit-session);
		border-bottom: 1px solid var(--line);
	}
	.r {
		display: inline-flex;
		align-items: center;
		justify-content: flex-end;
		gap: var(--s-2);
	}
	.done {
		color: var(--dust);
	}
	.todo {
		color: var(--dust);
	}
	.active {
		background: var(--current);
		color: var(--on-current);
		font-weight: 700;
		padding: 0 var(--s-2);
		grid-template-columns: 32px 1fr auto;
	}
	b {
		display: inline-flex;
	}
</style>
