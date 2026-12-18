<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	// Préparer now lives in the « La séance » sheet of Aujourd’hui; old links keep working.
	onMount(() => {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string
		void goto(`${resolve('/aujourdhui')}?seance=1`, { replaceState: true });
	});
</script>

<svelte:head><title>Helio — la séance</title></svelte:head>
