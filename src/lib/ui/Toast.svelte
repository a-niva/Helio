<script lang="ts">
	import { exitDrop } from './motion';
	let {
		message,
		actionLabel = 'Annuler',
		duration = 5000,
		contained = false,
		variant = 'default',
		onundo,
		onexpire
	}: {
		message: string;
		actionLabel?: string;
		duration?: number;
		contained?: boolean;
		/** posed: full width, 88 px, --t-h2 text, glued to the bottom edge. */
		variant?: 'default' | 'posed';
		onundo?: () => void;
		onexpire?: () => void;
	} = $props();

	$effect(() => {
		const id = setTimeout(() => onexpire?.(), duration);
		return () => clearTimeout(id);
	});
</script>

<div
	class="toast {variant} m-rise"
	class:contained
	role="status"
	data-testid="toast"
	data-exit-group="toast"
	out:exitDrop|global
>
	<span class="msg">{message}</span>
	<button type="button" data-testid="toast-undo" onclick={() => onundo?.()}>{actionLabel}</button>
	<span class="bar" style:animation-duration="{duration}ms" data-testid="toast-bar"></span>
</div>

<style>
	.toast {
		position: fixed;
		left: var(--s-3);
		right: var(--s-3);
		/* Above the dock (action zone) */
		bottom: calc(128px + env(safe-area-inset-bottom, 0px));
		min-height: var(--hit-session);
		background: var(--bone);
		color: var(--floor);
		border-radius: var(--r-2);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
		padding: 0 0 0 var(--s-4);
		font: 600 var(--fs-body-m) var(--f-txt);
		overflow: hidden;
		z-index: 60;
	}
	.toast.contained {
		position: absolute;
	}
	.msg {
		min-width: 0;
	}
	button {
		flex: none;
		min-width: var(--hit-session);
		height: var(--hit-session);
		padding: 0 var(--s-4);
		font: 800 20px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: underline;
		text-underline-offset: 6px;
		color: var(--floor);
	}
	button:focus-visible {
		outline: 3px solid var(--floor);
		outline-offset: -3px;
	}
	.bar {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 4px;
		width: 100%;
		background: var(--floor);
		opacity: 0.5;
		transform-origin: left;
		animation: drain linear forwards;
	}
	@keyframes drain {
		to {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			animation: none;
		}
	}
	.posed {
		left: 0;
		right: 0;
		bottom: 0;
		height: var(--btn-xl);
		border-radius: 0;
		padding: 0 var(--pad);
		font: var(--t-h2);
		text-transform: uppercase;
	}
	.posed.contained {
		position: absolute;
	}
	.posed button {
		height: var(--btn-xl);
		font-size: 28px;
	}
	.posed .bar {
		top: 0;
		bottom: auto;
	}
</style>
