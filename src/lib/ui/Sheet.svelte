<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		open = $bindable(false),
		label,
		contained = false,
		onclose,
		children
	}: {
		open?: boolean;
		label: string;
		/** Position inside the nearest positioned ancestor instead of the viewport. */
		contained?: boolean;
		onclose?: () => void;
		children: Snippet;
	} = $props();

	let panel = $state<HTMLElement>();
	let dy = $state(0);
	let dragging = $state(false);
	let startY = 0;
	let opener: Element | null = null;

	const FOCUSABLE =
		'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

	function close() {
		open = false;
		dy = 0;
		onclose?.();
	}

	$effect(() => {
		if (!open) return;
		opener = document.activeElement;
		panel?.focus();
		return () => {
			if (opener instanceof HTMLElement) opener.focus();
		};
	});

	function onkeydown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			close();
			return;
		}
		if (e.key !== 'Tab' || !panel) return;
		const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
		if (items.length === 0) {
			e.preventDefault();
			panel.focus();
			return;
		}
		const first = items[0];
		const last = items[items.length - 1];
		const active = document.activeElement;
		if (e.shiftKey && (active === first || active === panel)) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && active === last) {
			e.preventDefault();
			first.focus();
		}
	}

	function gripDown(e: PointerEvent) {
		dragging = true;
		startY = e.clientY;
		(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
	}
	function gripMove(e: PointerEvent) {
		if (dragging) dy = Math.max(0, e.clientY - startY);
	}
	function gripUp() {
		if (!dragging) return;
		dragging = false;
		if (dy > 80) close();
		else dy = 0;
	}
</script>

<svelte:window {onkeydown} />

{#if open}
	<div class="root" class:contained>
		<button class="scrim" type="button" tabindex="-1" aria-label="Fermer" onclick={close}></button>
		<div
			class="sheet"
			class:dragging
			role="dialog"
			aria-modal="true"
			aria-label={label}
			tabindex="-1"
			bind:this={panel}
			style:transform={dy ? `translateY(${dy}px)` : undefined}
		>
			<div
				class="grip"
				role="presentation"
				onpointerdown={gripDown}
				onpointermove={gripMove}
				onpointerup={gripUp}
				onpointercancel={gripUp}
			>
				<span></span>
			</div>
			{@render children()}
		</div>
	</div>
{/if}

<style>
	.root {
		position: fixed;
		inset: 0;
		z-index: 50;
	}
	.root.contained {
		position: absolute;
	}
	.scrim {
		position: absolute;
		inset: 0;
		width: 100%;
		background: var(--scrim);
		cursor: default;
	}
	.sheet {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		background: var(--slab);
		border-top: 2px solid var(--line);
		padding: 0 var(--pad) 28px;
		max-height: 85%;
		overflow-y: auto;
		scrollbar-width: none;
		animation: up 200ms cubic-bezier(0.2, 0.9, 0.3, 1.1);
		transition: transform 200ms cubic-bezier(0.2, 0.9, 0.3, 1.1);
	}
	.sheet.dragging {
		transition: none;
	}
	.sheet:focus {
		outline: none;
	}
	.grip {
		padding: 10px 0 16px;
		touch-action: none;
		cursor: grab;
	}
	.grip span {
		display: block;
		width: 44px;
		height: 4px;
		background: var(--line);
		margin: 0 auto;
	}
	@keyframes up {
		from {
			transform: translateY(100%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet {
			animation: fade 200ms linear;
			transition: none;
		}
		@keyframes fade {
			from {
				opacity: 0;
			}
		}
	}
</style>
