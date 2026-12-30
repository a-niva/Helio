<script lang="ts">
	let {
		options,
		value,
		label,
		testid,
		onchange
	}: {
		options: { value: string | number; label: string }[];
		value: string | number;
		label: string;
		testid?: string;
		onchange: (value: string | number) => void;
	} = $props();
</script>

<div class="seg" role="radiogroup" aria-label={label} data-testid={testid}>
	{#each options as o (o.value)}
		<button
			type="button"
			role="radio"
			aria-checked={o.value === value}
			class:on={o.value === value}
			data-testid={testid ? `${testid}-${o.value}` : undefined}
			onclick={() => onchange(o.value)}
		>
			{o.label}
		</button>
	{/each}
</div>

<style>
	.seg {
		display: flex;
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		padding: 3px;
		gap: 3px;
	}
	button {
		flex: 1;
		min-height: 44px;
		padding: 0 var(--s-2);
		display: grid;
		place-items: center;
		font: 600 15px var(--f-txt);
		color: var(--dust);
		border-radius: var(--r-1);
		text-align: center;
	}
	button.on {
		background: var(--bone);
		color: var(--floor);
	}
	button:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
