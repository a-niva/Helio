<script lang="ts">
	let {
		label,
		sub,
		checked,
		disabled = false,
		testid,
		onchange
	}: {
		label: string;
		sub?: string;
		checked: boolean;
		disabled?: boolean;
		testid?: string;
		onchange: (checked: boolean) => void;
	} = $props();
</script>

<button
	type="button"
	class="row"
	role="switch"
	aria-checked={checked}
	{disabled}
	data-testid={testid}
	onclick={() => onchange(!checked)}
>
	<span class="grow">
		<span class="lbl">{label}</span>
		{#if sub}<span class="sub">{sub}</span>{/if}
	</span>
	<span class="sw" class:on={checked} aria-hidden="true"></span>
</button>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: 56px;
		text-align: left;
	}
	.grow {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.sw {
		width: 56px;
		height: 32px;
		border-radius: var(--r-1);
		background: var(--slab-2);
		border: 2px solid var(--outline);
		position: relative;
		flex: none;
	}
	.sw::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 22px;
		height: 22px;
		background: var(--dust);
		border-radius: 1px;
		transition: left var(--d-2) var(--e-out);
	}
	.sw.on {
		background: var(--bone);
		border-color: var(--bone);
	}
	.sw.on::after {
		left: 27px;
		background: var(--floor);
	}
	.row:disabled .sw:not(.on) {
		border-color: var(--line);
	}
	.row:disabled {
		opacity: 0.5;
	}
	.row:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.sw::after {
			transition: none;
		}
	}
</style>
