<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		variant = 'primary',
		size = 'md',
		disabled = false,
		type = 'button',
		label,
		testid,
		onclick,
		children
	}: {
		/** primary = the one yellow CTA per screen; solid = bone fill; text = low emphasis. */
		variant?: 'primary' | 'ghost' | 'solid' | 'text' | 'danger';
		size?: 'md' | 'xl';
		disabled?: boolean;
		type?: 'button' | 'submit';
		label?: string;
		testid?: string;
		onclick?: (e: MouseEvent) => void;
		children: Snippet;
	} = $props();
</script>

<button
	class="btn {variant} {size}"
	{type}
	{disabled}
	aria-label={label}
	data-testid={testid}
	{onclick}
>
	{@render children()}
</button>

<style>
	.btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-2);
		width: 100%;
		min-height: var(--hit-session);
		border-radius: var(--r-2);
		font: 800 26px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.primary {
		height: var(--btn);
		background: var(--action);
		color: var(--on-action);
		box-shadow: inset 0 -4px 0 var(--edge);
	}
	.primary.xl {
		height: var(--btn-xl);
		font-size: 30px;
	}
	.solid {
		height: var(--hit-session);
		background: var(--bone);
		color: var(--floor);
	}
	.ghost {
		height: var(--hit-session);
		font-size: 20px;
		border: 2px solid var(--outline);
	}
	.ghost:disabled {
		border-color: var(--line);
	}
	.text {
		height: var(--hit-min);
		min-height: var(--hit-min);
		font: 600 15px var(--f-txt);
		letter-spacing: 0;
		text-transform: none;
		color: var(--dust);
	}
	.danger {
		height: var(--hit-min);
		min-height: var(--hit-min);
		font: 600 15px var(--f-txt);
		letter-spacing: 0;
		text-transform: none;
		color: var(--pr-text);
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
