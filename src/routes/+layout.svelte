<script lang="ts">
	import '$lib/ui/fonts.css';
	import '$lib/ui/tokens.css';
	import '$lib/ui/press.css';
	import { initTheme } from '$lib/ui/theme';
	import { trackNavDepth } from '$lib/nav/back';
	import PwaUpdate from '$lib/pwa/PwaUpdate.svelte';

	let { children } = $props();

	initTheme();
	trackNavDepth();
</script>

{@render children()}
<PwaUpdate />
