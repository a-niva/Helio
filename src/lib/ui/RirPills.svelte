<script lang="ts">
	let {
		value = $bindable(null),
		suggested = null,
		label = 'Réserve',
		onchange
	}: {
		value?: number | null;
		suggested?: number | null;
		label?: string;
		onchange?: (value: number | null) => void;
	} = $props();

	const options = [
		{ v: 0, text: '0' },
		{ v: 1, text: '1' },
		{ v: 2, text: '2' },
		{ v: 3, text: '3' },
		{ v: 4, text: '4+' }
	];

	function pick(v: number) {
		value = value === v ? null : v;
		onchange?.(value);
	}
</script>

<div class="chips" role="radiogroup" aria-label={label}>
	{#each options as o (o.v)}
		<button
			type="button"
			class="chip"
			class:on={value === o.v}
			class:sugg={value !== o.v && suggested === o.v}
			role="radio"
			aria-checked={value === o.v}
			aria-label={`${label} ${o.text}`}
			onclick={() => pick(o.v)}
		>
			{o.text}
		</button>
	{/each}
</div>

<style>
	.chips {
		display: flex;
		gap: 8px;
	}
	.chip {
		flex: 1;
		height: 56px;
		display: grid;
		place-items: center;
		border: 2px solid var(--line);
		border-radius: var(--r);
		font: 800 22px var(--f-display);
	}
	.chip.on {
		background: var(--plate);
		border-color: var(--plate);
		color: var(--floor);
	}
	.chip.sugg {
		border-color: var(--coach);
		color: var(--coach);
	}
	.chip:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
