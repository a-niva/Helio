<script lang="ts">
	import '$lib/ui/fonts.css';
	import '$lib/ui/tokens.css';
	import { initTheme } from '$lib/ui/theme';
	import PwaUpdate from '$lib/pwa/PwaUpdate.svelte';

	let { children } = $props();

	initTheme();
</script>

{@render children()}
<PwaUpdate />
