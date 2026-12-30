<script lang="ts" module>
	/** Open sheets, last = topmost: only the topmost one reacts to Escape and traps Tab. */
	const openStack: symbol[] = [];
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import { exitScrim, exitSheet } from './motion';

	let {
		open = $bindable(false),
		detent = $bindable('auto'),
		label,
		title,
		contained = false,
		column = false,
		onclose,
		children
	}: {
		open?: boolean;
		/** auto = content height up to 90 %; half = 50 %; full = 90 %. */
		detent?: 'auto' | 'half' | 'full';
		/** Accessible name. */
		label: string;
		/** Visible title (--t-h2); omit to keep the sheet title-less. */
		title?: string;
		/** Position inside the nearest positioned ancestor instead of the viewport. */
		contained?: boolean;
		/** Flex column at a fixed height: the grip and header stay put, the content manages its own scroll. */
		column?: boolean;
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
		onclose?.();
	}

	const id = Symbol('sheet');

	$effect(() => {
		if (!open) return;
		dy = 0;
		opener = document.activeElement;
		openStack.push(id);
		panel?.focus();
		return () => {
			const i = openStack.lastIndexOf(id);
			if (i >= 0) openStack.splice(i, 1);
			if (opener instanceof HTMLElement) opener.focus();
		};
	});

	function onkeydown(e: KeyboardEvent) {
		if (!open || openStack[openStack.length - 1] !== id) return;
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
		if (dragging) dy = e.clientY - startY;
	}
	function gripUp() {
		if (!dragging) return;
		dragging = false;
		if (dy > 80) {
			if (detent === 'full') {
				detent = 'half';
				dy = 0;
			} else close();
		} else if (dy < -60 && detent === 'half') {
			detent = 'full';
			dy = 0;
		} else dy = 0;
	}
</script>

<svelte:window {onkeydown} />

{#if open}
	<div class="root" class:contained>
		<button
			class="scrim m-scrim"
			type="button"
			tabindex="-1"
			aria-hidden="true"
			onclick={close}
			out:exitScrim
		></button>
		<div
			class="sheet m-sheet {detent}"
			class:column
			out:exitSheet
			class:dragging
			role="dialog"
			aria-modal="true"
			aria-label={label}
			tabindex="-1"
			bind:this={panel}
			style:transform={dy > 0 ? `translateY(${dy}px)` : undefined}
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
			<div class="head">
				{#if title}<h2 class="sheet-title">{title}</h2>{:else}<span></span>{/if}
				<button
					type="button"
					class="close press-c"
					aria-label="Fermer"
					data-testid="sheet-close"
					onclick={close}
				>
					<Icon name="close" />
				</button>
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
		border-radius: var(--r-sheet) var(--r-sheet) 0 0;
		padding: 0 var(--pad) calc(var(--s-5) + env(safe-area-inset-bottom, 0px));
		max-height: 90%;
		overflow-y: auto;
		scrollbar-width: none;
		color: var(--bone);
		transition:
			transform var(--d-3) var(--e-spring),
			height var(--d-3) var(--e-out);
	}
	.sheet.half {
		height: 50%;
	}
	.sheet.full {
		height: 90%;
	}
	.sheet.column {
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	.sheet.column > .grip,
	.sheet.column > .head {
		flex: none;
	}
	.sheet.dragging {
		transition: none;
	}
	.sheet:focus {
		outline: none;
	}
	.grip {
		padding: var(--s-2) 0 0;
		touch-action: none;
		cursor: grab;
	}
	.grip span {
		display: block;
		width: 44px;
		height: 4px;
		background: var(--outline);
		margin: 0 auto;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
		min-height: var(--hit-min);
		margin-bottom: var(--s-3);
	}
	.sheet-title {
		font: var(--t-h2);
		text-transform: uppercase;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.close {
		flex: none;
		width: var(--hit-min);
		height: var(--hit-min);
		margin-right: calc(-1 * var(--s-2));
		display: grid;
		place-items: center;
		color: var(--dust-on-slab);
	}
	.close:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet {
			transition: none;
		}
	}
</style>
