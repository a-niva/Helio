<!--
	HourglassFill — full-bleed background that rises from the bottom like an hourglass
	(vision v4 §5.3, choices 7A + 7C): progress reads from across the room, without reading.
	Absolute, inset 0, aria-hidden, no pointer events. Put it FIRST in a `position: relative`
	parent and keep the content after it positioned (or in a later stacking order): it paints
	behind. Color --slab-2 over the parent's background.
	It never animates its height: a full-size layer scaled with transform: scaleY(fraction) from
	transform-origin bottom (compositor only, no layout shift). Each change glides linearly over
	`step` ms, so a once-per-second fraction climbs continuously. Under reduced motion it moves
	by 10 % steps, without transition.
	Props:
	- fraction: number  0 (empty) to 1 (full); clamped
	- step?: number     duration of the linear glide between two values, ms (default 1000, one tick)
-->
<script lang="ts">
	import { prefersReducedMotion } from './motion';

	let { fraction, step = 1000 }: { fraction: number; step?: number } = $props();

	let reduced = $state(prefersReducedMotion());
	$effect(() => {
		if (typeof matchMedia !== 'function') return;
		const mq = matchMedia('(prefers-reduced-motion: reduce)');
		const on = () => (reduced = mq.matches);
		mq.addEventListener('change', on);
		return () => mq.removeEventListener('change', on);
	});

	const clamped = $derived(Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0)));
	const shown = $derived(reduced ? Math.floor(clamped * 10 + 1e-9) / 10 : clamped);
</script>

<div
	class="hgf"
	class:hgf-reduced={reduced}
	aria-hidden="true"
	data-testid="hourglass"
	data-fill={Math.round(shown * 1000) / 1000}
	style:--hgf-step={`${step}ms`}
>
	<div class="hgf-sand" style:transform={`scaleY(${shown})`}></div>
</div>

<style>
	.hgf {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.hgf-sand {
		position: absolute;
		inset: 0;
		background: var(--slab-2);
		transform-origin: bottom;
		transition: transform var(--hgf-step) linear;
		will-change: transform;
	}
	.hgf-reduced .hgf-sand {
		transition: none;
	}
</style>
