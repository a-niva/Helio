<script lang="ts">
	let {
		message,
		actionLabel = 'Annuler',
		duration = 5000,
		contained = false,
		onundo,
		onexpire
	}: {
		message: string;
		actionLabel?: string;
		duration?: number;
		contained?: boolean;
		onundo?: () => void;
		onexpire?: () => void;
	} = $props();

	$effect(() => {
		const id = setTimeout(() => onexpire?.(), duration);
		return () => clearTimeout(id);
	});
</script>

<div class="toast" class:contained role="status">
	<span>{message}</span>
	<button type="button" onclick={() => onundo?.()}>{actionLabel}</button>
	<span class="bar" style:animation-duration="{duration}ms" data-testid="toast-bar"></span>
</div>

<style>
	.toast {
		position: fixed;
		left: 12px;
		right: 12px;
		bottom: 128px;
		min-height: 56px;
		background: var(--bone);
		color: var(--floor);
		border-radius: var(--r);
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 0 0 16px;
		font-weight: 600;
		overflow: hidden;
		z-index: 60;
	}
	.toast.contained {
		position: absolute;
	}
	button {
		min-width: 56px;
		height: 56px;
		padding: 0 16px;
		font: 800 20px var(--f-display);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--plate-ink);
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
		background: var(--plate);
		transform-origin: left;
		animation: drain linear forwards;
	}
	@keyframes drain {
		to {
			transform: scaleX(0);
		}
	}
</style>
