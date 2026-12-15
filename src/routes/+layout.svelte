<script lang="ts">
	import '$lib/ui/fonts.css';
	import '$lib/ui/tokens.css';
	import { initTheme } from '$lib/ui/theme';

	let { children } = $props();

	initTheme();
</script>

{@render children()}
