<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		variant = 'primary',
		size = 'md',
		disabled = false,
		type = 'button',
		label,
		onclick,
		children
	}: {
		variant?: 'primary' | 'ghost';
		size?: 'md' | 'xl';
		disabled?: boolean;
		type?: 'button' | 'submit';
		label?: string;
		onclick?: (e: MouseEvent) => void;
		children: Snippet;
	} = $props();
</script>

<button class="btn {variant} {size}" {type} {disabled} aria-label={label} {onclick}>
	{@render children()}
</button>

<style>
	.btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		min-height: 56px;
		border-radius: var(--r);
		font: 800 26px var(--f-display);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.primary {
		height: 72px;
		background: var(--plate);
		color: var(--floor);
		box-shadow: inset 0 -4px 0 var(--edge-soft);
	}
	.primary.xl {
		height: 88px;
		font-size: 30px;
	}
	.ghost {
		height: 56px;
		font-size: 20px;
		border: 2px solid var(--line);
	}
	.btn:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.btn:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
	.btn:not(:disabled):active {
		transform: translateY(1px);
	}
	@media (prefers-reduced-motion: reduce) {
		.btn:not(:disabled):active {
			transform: none;
		}
	}
</style>
