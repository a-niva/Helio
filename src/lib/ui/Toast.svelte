<!--
	Toast — undo banner (vision v4 §5.3 item 6): --slab-2 with --bone text, never a light bar.
	`stamp` plays celebrate() on the message when it appears ('set' for a logged set, 'record' when
	that set is a record); visual only, the haptics and sounds stay with the feedback layer.
-->
<script lang="ts">
	import { celebrateWhenSettled, exitDrop, type CelebrateKind } from './motion';
	let {
		message,
		actionLabel = 'Annuler',
		duration = 5000,
		contained = false,
		variant = 'default',
		stamp,
		onundo,
		onexpire
	}: {
		message: string;
		actionLabel?: string;
		duration?: number;
		contained?: boolean;
		/** posed: full width, 88 px, --t-h2 text, glued to the bottom edge. */
		variant?: 'default' | 'posed';
		/** Festive stamp on the message (vision v4 §6). */
		stamp?: CelebrateKind;
		onundo?: () => void;
		onexpire?: () => void;
	} = $props();

	$effect(() => {
		const id = setTimeout(() => onexpire?.(), duration);
		return () => clearTimeout(id);
	});

	/**
	 * UI-HIERARCHIE.md R6: never over the screen's actions. Unless the screen reserved a band
	 * (--toast-at, the session), sit just above the lowest dock / tab bar, else near the bottom.
	 */
	function clearDock(node: HTMLElement) {
		if (contained || variant !== 'default') return;
		// The session reserves its own band (NoticeSlot sets --toast-at, maybe after this mounts).
		if (node.closest('.seance')) return;
		if (getComputedStyle(node).getPropertyValue('--toast-at').trim()) return;
		const docks = document.querySelectorAll<HTMLElement>('.dock, nav.tabs, [data-dock]');
		let top = Infinity;
		for (const d of docks) {
			const r = d.getBoundingClientRect();
			if (r.height > 0 && r.top > innerHeight / 2) top = Math.min(top, r.top);
		}
		if (top !== Infinity) node.style.bottom = `${Math.round(innerHeight - top + 12)}px`;
		else node.style.bottom = 'calc(var(--s-4) + env(safe-area-inset-bottom, 0px))';
	}
</script>

<div
	class="toast {variant} m-rise"
	class:contained
	role="status"
	data-testid="toast"
	data-exit-group="toast"
	out:exitDrop|global
	use:clearDock
>
	{#if stamp}
		<span
			class="msg stamp"
			data-stamp={stamp}
			use:celebrateWhenSettled={{ kind: stamp, settle: 'upright' }}
		>
			{message}
		</span>
	{:else}
		<span class="msg">{message}</span>
	{/if}
	<button type="button" data-testid="toast-undo" onclick={() => onundo?.()}>{actionLabel}</button>
	<span class="bar" style:animation-duration="{duration}ms" data-testid="toast-bar"></span>
</div>

<style>
	.toast {
		position: fixed;
		/* R6: as wide as its content, centred, never the full width */
		left: var(--pad);
		right: var(--pad);
		width: fit-content;
		max-width: 400px;
		margin-inline: auto;
		/* In the band reserved above the dock (--toast-at, set by the screen) or at the default height */
		bottom: var(--toast-at, calc(var(--toast-bottom) + env(safe-area-inset-bottom, 0px)));
		min-height: var(--hit-session);
		background: var(--slab-2);
		color: var(--bone);
		border: var(--b-1) solid var(--line);
		border-radius: var(--r-1);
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
	.msg.stamp {
		display: inline-block;
		transform-origin: left center;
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
		color: var(--bone);
	}
	button:focus-visible {
		outline: 3px solid var(--bone);
		outline-offset: -3px;
	}
	.bar {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 4px;
		width: 100%;
		background: var(--bone);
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
		width: auto;
		max-width: none;
		bottom: 0;
		height: var(--btn-xl);
		border-width: var(--b-1) 0 0;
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
