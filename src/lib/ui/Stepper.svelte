<script lang="ts">
	import { onDestroy } from 'svelte';
	import CoachValue from './CoachValue.svelte';
	import { formatNumber } from './format';

	let {
		value = $bindable(0),
		step = 1,
		min = 0,
		max = Infinity,
		source = 'user',
		label,
		unit,
		decLabel,
		incLabel,
		haptic,
		maxHint,
		minHint,
		hintLink,
		onwhy,
		fluid = false,
		onchange
	}: {
		value?: number;
		step?: number;
		min?: number;
		max?: number;
		/** coach: value proposed by Helio (--coach); turns --bone as soon as the user steps. */
		source?: 'user' | 'coach';
		label: string;
		unit?: string;
		decLabel?: string;
		incLabel?: string;
		/** Called on every step (wire to device haptics 'tap'). */
		haptic?: () => void;
		/** Explains the disabled + (tap shows it for 2 s), e.g. lexicon L-19. */
		maxHint?: string;
		minHint?: string;
		/** Link shown with the hint. */
		hintLink?: { label: string; onclick: () => void };
		/** Shows the ◆ glyph on a coach value; tap opens the "why" screen. */
		onwhy?: () => void;
		/** R2: value sized clamp(96px, 13dvh, 132px), capped by the width (cqi). Default off. */
		fluid?: boolean;
		onchange?: (value: number) => void;
	} = $props();

	const FIRST_DELAY = 300;
	const REPEAT_DELAY = 80;
	const HINT_MS = 2000;

	let delayTimer: ReturnType<typeof setTimeout> | undefined;
	let repeatTimer: ReturnType<typeof setInterval> | undefined;
	let hintTimer: ReturnType<typeof setTimeout> | undefined;
	let hint = $state<string | null>(null);
	let touched = $state(false);

	$effect(() => {
		void source;
		touched = false;
	});

	function clamp(n: number): number {
		return Math.min(max, Math.max(min, Math.round(n * 1000) / 1000));
	}

	function bump(dir: 1 | -1): boolean {
		const next = clamp(value + dir * step);
		if (next === value) return false;
		value = next;
		touched = true;
		haptic?.();
		onchange?.(next);
		return true;
	}

	function stop() {
		clearTimeout(delayTimer);
		clearInterval(repeatTimer);
		delayTimer = repeatTimer = undefined;
	}

	function showHint(text: string | undefined) {
		if (!text) return;
		hint = text;
		clearTimeout(hintTimer);
		hintTimer = setTimeout(() => (hint = null), HINT_MS);
	}

	function start(dir: 1 | -1) {
		stop();
		if (!bump(dir)) {
			showHint(dir === 1 ? maxHint : minHint);
			return;
		}
		delayTimer = setTimeout(() => {
			repeatTimer = setInterval(() => {
				if (!bump(dir)) stop();
			}, REPEAT_DELAY);
		}, FIRST_DELAY);
	}

	function keyboardClick(e: MouseEvent, dir: 1 | -1) {
		// Pointer clicks are handled on pointerdown; detail 0 means keyboard activation.
		if (e.detail === 0) {
			if (!bump(dir)) showHint(dir === 1 ? maxHint : minHint);
		}
	}

	onDestroy(() => {
		stop();
		clearTimeout(hintTimer);
	});

	const atMin = $derived(value <= min);
	const atMax = $derived(value >= max);
	const coach = $derived(source === 'coach' && !touched);
	// With a hint the button stays focusable and tappable (aria-disabled); otherwise native disabled.
	const nativeDecOff = $derived(atMin && !minHint);
	const nativeIncOff = $derived(atMax && !maxHint);
</script>

<div class="stepper" class:fluid role="group" aria-label={label}>
	<button
		type="button"
		class="sq press-c"
		aria-label={decLabel ?? `Moins : ${label}`}
		disabled={nativeDecOff}
		aria-disabled={atMin ? 'true' : undefined}
		data-testid="stepper-dec"
		onpointerdown={() => start(-1)}
		onpointerup={stop}
		onpointerleave={stop}
		onpointercancel={stop}
		onclick={(e) => keyboardClick(e, -1)}
	>
		−
	</button>
	<span
		class="big"
		class:coach
		class:m-flash-coach={source === 'coach' && touched}
		data-source={coach ? 'coach' : 'user'}
		aria-live="polite"
	>
		{#if coach && onwhy}
			<CoachValue {onwhy}>{formatNumber(value)}</CoachValue>
		{:else}
			{formatNumber(value)}
		{/if}{#if unit}<small>{unit}</small>{/if}
	</span>
	<button
		type="button"
		class="sq press-c"
		aria-label={incLabel ?? `Plus : ${label}`}
		disabled={nativeIncOff}
		aria-disabled={atMax ? 'true' : undefined}
		data-testid="stepper-inc"
		onpointerdown={() => start(1)}
		onpointerup={stop}
		onpointerleave={stop}
		onpointercancel={stop}
		onclick={(e) => keyboardClick(e, 1)}
	>
		+
	</button>
	{#if hint}
		<div class="hint m-rise" role="status" data-testid="stepper-hint">
			<span>{hint}</span>
			{#if hintLink}<button type="button" class="link" onclick={hintLink.onclick}>
					{hintLink.label}
				</button>{/if}
		</div>
	{/if}
</div>

<style>
	.stepper {
		position: relative;
		display: flex;
		align-items: center;
		gap: var(--s-3);
		touch-action: manipulation;
	}
	/* Same cqi principle as VoiceCounter: the stepper is the container, so the value never overflows */
	.stepper.fluid {
		container-type: inline-size;
	}
	.fluid .big {
		font-size: min(clamp(96px, 13dvh, 132px), 33cqi);
	}
	.sq {
		width: var(--stepper);
		height: var(--stepper);
		flex: none;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-2);
		font: 700 34px/1 var(--f-txt);
		border-bottom: 3px solid var(--shadow-ink);
		user-select: none;
		-webkit-user-select: none;
	}
	.sq:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.sq:disabled,
	.sq[aria-disabled='true'] {
		opacity: 0.35;
	}
	.sq:disabled {
		cursor: not-allowed;
	}
	.big {
		flex: 1;
		min-width: 0;
		text-align: center;
		font: var(--t-value);
		font-variant-numeric: tabular-nums;
		color: var(--bone);
	}
	.big.coach {
		color: var(--coach);
	}
	small {
		font-size: 0.3em;
		margin-left: var(--s-2);
		color: var(--dust);
	}
	.hint {
		position: absolute;
		left: 0;
		right: 0;
		bottom: calc(100% + var(--s-2));
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
		padding: var(--s-3) var(--s-4);
		background: var(--bone);
		color: var(--floor);
		border-radius: var(--r-2);
		font: 600 15px/1.4 var(--f-txt);
		z-index: 5;
	}
	.hint .link {
		font: 800 16px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: underline;
		text-underline-offset: 4px;
		min-height: var(--hit-min);
		display: inline-flex;
		align-items: center;
	}
</style>
