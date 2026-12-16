<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onDestroy } from 'svelte';
	import { pulseCurrent } from '$lib/device/haptics';

	let {
		duration = 300,
		disabledUntil = 0,
		exclude,
		label = 'Maintiens pour valider',
		testid = 'hold-zone',
		haptic,
		onconfirm,
		children
	}: {
		/** Press length that confirms, ms. */
		duration?: number;
		/** Timestamp (Date.now() scale): presses before it are ignored. */
		disabledUntil?: number;
		/** CSS selector of zones inside that must not start a hold (the posed ± buttons). */
		exclude?: string;
		/** Accessible name; Enter, Space and screen-reader activation confirm immediately. */
		label?: string;
		testid?: string;
		/** Defaults to the hold_end pulse (honours Vibrations); false when the caller already pulses. */
		haptic?: (() => void) | false;
		onconfirm?: () => void;
		children?: Snippet;
	} = $props();

	const MOVE_SLOP = 24;

	let root = $state<HTMLElement>();
	let holding = $state(false);
	let ring = $state({ x: 0, y: 0, key: 0 });
	let timer: ReturnType<typeof setTimeout> | undefined;
	let origin = { x: 0, y: 0 };

	const locked = () => Date.now() < disabledUntil;

	function confirm() {
		if (haptic !== false) (haptic ?? defaultHaptic)();
		onconfirm?.();
		root?.dispatchEvent(new CustomEvent('confirm', { bubbles: true }));
	}

	function defaultHaptic() {
		pulseCurrent('hold_end');
	}

	function cancel() {
		clearTimeout(timer);
		timer = undefined;
		holding = false;
	}

	function down(e: PointerEvent) {
		if (e.button > 0 || timer || !root) return;
		if (exclude && (e.target as Element).closest(exclude)) return;
		if (locked()) return;
		const r = root.getBoundingClientRect();
		origin = { x: e.clientX, y: e.clientY };
		ring = { x: e.clientX - r.left, y: e.clientY - r.top, key: ring.key + 1 };
		holding = true;
		timer = setTimeout(() => {
			timer = undefined;
			holding = false;
			if (!locked()) confirm();
		}, duration);
	}

	function move(e: PointerEvent) {
		if (!timer) return;
		if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > MOVE_SLOP) cancel();
	}

	function keydown(e: KeyboardEvent) {
		if (e.target !== root || e.repeat) return;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			confirm();
		}
	}

	function click(e: MouseEvent) {
		// detail 0: activation by assistive technology (no pointer involved)
		if (e.detail === 0 && e.target === root) confirm();
	}

	onDestroy(cancel);
</script>

<div
	bind:this={root}
	class="hold"
	role="button"
	tabindex="0"
	aria-label={label}
	data-testid={testid}
	data-holding={holding}
	onpointerdown={down}
	onpointermove={move}
	onpointerup={cancel}
	onpointercancel={cancel}
	onpointerleave={cancel}
	oncontextmenu={(e) => e.preventDefault()}
	onkeydown={keydown}
	onclick={click}
>
	{@render children?.()}
	{#if holding}
		{#key ring.key}
			<svg
				class="ring"
				viewBox="0 0 120 120"
				width="120"
				height="120"
				style:left="{ring.x}px"
				style:top="{ring.y}px"
				style:--hold-ms="{duration}ms"
				data-testid="hold-ring"
				aria-hidden="true"
			>
				<circle cx="60" cy="60" r="56" pathLength="100" />
			</svg>
		{/key}
	{/if}
</div>

<style>
	.hold {
		position: relative;
		touch-action: manipulation;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	.hold:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	.ring {
		position: absolute;
		margin: -60px 0 0 -60px;
		pointer-events: none;
		transform: rotate(-90deg);
	}
	.ring circle {
		fill: none;
		stroke: var(--bone);
		stroke-width: 6;
		stroke-dasharray: 100;
		stroke-dashoffset: 100;
		animation: hold-fill var(--hold-ms) linear forwards;
	}
	@keyframes hold-fill {
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ring circle {
			animation: none;
			stroke-dashoffset: 0;
		}
	}
</style>
