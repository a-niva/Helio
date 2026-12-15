<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { allEvents } from '$lib/db';
	import { needsOnboarding } from '$lib/settings/change';
	import { asRoute } from '$lib/settings/nav';

	// Entry point: the onboarding until a profile exists, then Aujourd'hui.
	onMount(async () => {
		const events = await allEvents().catch(() => []);
		await goto(resolve(asRoute(needsOnboarding(events) ? '/onboarding' : '/aujourdhui')), {
			replaceState: true
		});
	});
</script>

<main class="boot" aria-busy="true">
	<h1>HELIO</h1>
</main>

<style>
	.boot {
		min-height: 100dvh;
		background: var(--floor);
		display: grid;
		place-items: center;
	}
	h1 {
		font-family: var(--f-display);
		font-weight: 900;
		font-size: var(--fs-title-xl);
		letter-spacing: 0.06em;
		color: var(--bone);
	}
</style>
