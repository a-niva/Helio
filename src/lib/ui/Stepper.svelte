<script lang="ts">
	import { onDestroy } from 'svelte';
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
		onchange
	}: {
		value?: number;
		step?: number;
		min?: number;
		max?: number;
		source?: 'user' | 'coach';
		label: string;
		unit?: string;
		decLabel?: string;
		incLabel?: string;
		onchange?: (value: number) => void;
	} = $props();

	const FIRST_DELAY = 300;
	const REPEAT_DELAY = 80;

	let delayTimer: ReturnType<typeof setTimeout> | undefined;
	let repeatTimer: ReturnType<typeof setInterval> | undefined;

	function clamp(n: number): number {
		return Math.min(max, Math.max(min, Math.round(n * 1000) / 1000));
	}

	function bump(dir: 1 | -1): boolean {
		const next = clamp(value + dir * step);
		if (next === value) return false;
		value = next;
		onchange?.(next);
		return true;
	}

	function stop() {
		clearTimeout(delayTimer);
		clearInterval(repeatTimer);
		delayTimer = repeatTimer = undefined;
	}

	function start(dir: 1 | -1) {
		stop();
		if (!bump(dir)) return;
		delayTimer = setTimeout(() => {
			repeatTimer = setInterval(() => {
				if (!bump(dir)) stop();
			}, REPEAT_DELAY);
		}, FIRST_DELAY);
	}

	function keyboardClick(e: MouseEvent, dir: 1 | -1) {
		// Pointer clicks are handled on pointerdown; detail 0 means keyboard activation.
		if (e.detail === 0) bump(dir);
	}

	onDestroy(stop);

	const atMin = $derived(value <= min);
	const atMax = $derived(value >= max);
</script>

<div class="stepper" role="group" aria-label={label}>
	<button
		type="button"
		class="sq"
		aria-label={decLabel ?? `Moins : ${label}`}
		disabled={atMin}
		onpointerdown={() => start(-1)}
		onpointerup={stop}
		onpointerleave={stop}
		onpointercancel={stop}
		onclick={(e) => keyboardClick(e, -1)}
	>
		−
	</button>
	<span class="big" class:coach={source === 'coach'} data-source={source} aria-live="polite">
		{formatNumber(value)}{#if unit}<small>{unit}</small>{/if}
	</span>
	<button
		type="button"
		class="sq"
		aria-label={incLabel ?? `Plus : ${label}`}
		disabled={atMax}
		onpointerdown={() => start(1)}
		onpointerup={stop}
		onpointerleave={stop}
		onpointercancel={stop}
		onclick={(e) => keyboardClick(e, 1)}
	>
		+
	</button>
</div>

<style>
	.stepper {
		display: flex;
		align-items: center;
		gap: 10px;
		touch-action: manipulation;
	}
	.sq {
		width: 64px;
		height: 64px;
		flex: none;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r);
		font: 700 34px/1 var(--f-body);
		border-bottom: 3px solid var(--edge-step);
		user-select: none;
		-webkit-user-select: none;
	}
	.sq:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.sq:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
	.big {
		flex: 1;
		min-width: 0;
		text-align: center;
		font: 800 96px/0.9 var(--f-display);
		font-variant-numeric: tabular-nums;
		color: var(--bone);
	}
	.big.coach {
		color: var(--coach);
	}
	small {
		font-size: 0.3em;
		margin-left: 6px;
		color: var(--dust);
	}
</style>
