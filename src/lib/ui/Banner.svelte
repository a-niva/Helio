<script lang="ts">
	import type { Snippet } from 'svelte';

	let { variant = 'info', children }: { variant?: 'info' | 'warning'; children: Snippet } =
		$props();
</script>

<div class="banner {variant}" role={variant === 'warning' ? 'alert' : 'status'}>
	<b aria-hidden="true">{variant === 'warning' ? '!' : 'i'}</b>
	<div>{@render children()}</div>
</div>

<style>
	.banner {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		background: var(--slab);
		border-left: 3px solid var(--coach);
		padding: 12px 14px;
		font-size: 15px;
		line-height: 1.45;
	}
	.warning {
		border-left-color: var(--plate);
	}
	b {
		flex: none;
		width: 20px;
		height: 20px;
		display: grid;
		place-items: center;
		font: 700 12px var(--f-mono);
		border-radius: 2px;
		background: var(--coach);
		color: var(--floor);
		margin-top: 1px;
	}
	.warning b {
		background: var(--plate);
	}
</style>
