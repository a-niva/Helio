<script lang="ts">
	import { onMount } from 'svelte';
	import { pulseCurrent } from '$lib/device/haptics';
	import { playCurrent } from '$lib/device/sounds';

	let { label = 'Record', animate = true }: { label?: string; animate?: boolean } = $props();

	// Once, when the stamp lands (a static stamp stays silent).
	onMount(() => {
		if (!animate) return;
		pulseCurrent('record');
		playCurrent('record');
	});
</script>

<span class="stamp" class:m-stamp={animate} data-testid="record-stamp">{label}</span>

<style>
	.stamp {
		display: inline-block;
		border: 3px solid var(--pr);
		color: var(--pr);
		padding: var(--s-1) var(--s-3) 2px;
		font: 900 30px/1 var(--f-num);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		transform: rotate(-4deg);
		box-shadow:
			inset 0 0 0 2px var(--floor),
			inset 0 0 0 4px var(--pr);
	}
</style>
