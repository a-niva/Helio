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
		transition: background-color var(--d-4) var(--e-inout);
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
