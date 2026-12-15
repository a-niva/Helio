<script lang="ts">
	let { value, testid }: { value: number; testid?: string } = $props();
</script>

<!-- M-14: the digits roll when the number changes -->
<b class="t-h2" data-testid={testid} aria-live="polite">
	{#key value}<span class="m-roll">{value}</span>{/key}
</b>

<style>
	b {
		display: inline-block;
		overflow: hidden;
		vertical-align: bottom;
		font-variant-numeric: tabular-nums;
	}
	span {
		display: inline-block;
	}
</style>
