<script lang="ts">
	import { SessionHeader as Header } from '$lib/ui';
	import { getSessionController, railGroups, railIndexOf } from '$lib/session';
	import { getHandsFree } from './posee/live.svelte';

	let { posed = false }: { posed?: boolean } = $props();

	const ctrl = getSessionController();
	const hf = getHandsFree();
	let host = $state<HTMLElement>();

	const groups = $derived(ctrl.session ? railGroups(ctrl.session) : []);

	// M-03: the segment of the set just done is the shared element the counter shrinks into.
	$effect(() => {
		if (!host) return;
		const idx =
			ctrl.phase === 'rest' && ctrl.session ? railIndexOf(ctrl.session, ctrl.lastSet) : -1;
		host.querySelectorAll<HTMLElement>('[data-testid="rail-segment"]').forEach((el, i) => {
			el.style.setProperty('view-transition-name', i === idx ? 'counter' : 'none');
		});
	});
</script>

<div bind:this={host} class="host">
	<Header
		elapsed={ctrl.elapsedMs / 1000}
		{groups}
		{posed}
		voice={hf.indicator === 'heard' ? 'listening' : hf.indicator}
		paused={ctrl.paused}
		onpause={() => (ctrl.paused ? ctrl.resume() : ctrl.pause())}
	/>
</div>

<style>
	.host {
		flex: none;
	}
</style>
