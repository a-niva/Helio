<script lang="ts">
	import type { Snippet } from 'svelte';
	import { providePosture } from './posture';

	let { posed = true, children }: { posed?: boolean; children: Snippet } = $props();

	providePosture(() => posed);
</script>

<div class="posture" class:posed>
	{@render children()}
</div>

<style>
	.posture {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		background: var(--floor);
		transition: background 300ms ease-in-out;
	}
	.posture.posed {
		background: var(--posed);
	}
	@media (prefers-reduced-motion: reduce) {
		.posture {
			transition: none;
		}
	}
</style>
