<script lang="ts">
	import { formatDuration } from './format';

	let {
		remaining,
		total,
		label = 'Repos',
		note
	}: { remaining: number; total: number; label?: string; note?: string } = $props();

	const C = 2 * Math.PI * 104;
	const over = $derived(remaining < 0);
	const ending = $derived(remaining >= 0 && remaining <= 3);
	const fraction = $derived(total > 0 ? Math.min(1, Math.max(0, remaining / total)) : 0);
	const time = $derived(over ? `+${formatDuration(-remaining)}` : formatDuration(remaining));
</script>

<div
	class="ring"
	role="timer"
	aria-label={`${label} : ${time} restant sur ${formatDuration(total)}`}
	data-ending={ending}
>
	<svg width="240" height="240" viewBox="0 0 232 232" aria-hidden="true">
		<circle class="track" cx="116" cy="116" r="104" />
		<circle
			class="arc"
			class:ok={ending}
			cx="116"
			cy="116"
			r="104"
			stroke-dasharray={C}
			stroke-dashoffset={C * (1 - fraction)}
		/>
		<circle class="ticks" cx="116" cy="116" r="85" />
	</svg>
	<div class="center">
		<span class="lbl">{label}</span>
		<span class="time" class:ok={ending} class:over>{time}</span>
		<span class="sub">sur {formatDuration(total)}{note ? ` · ${note}` : ''}</span>
	</div>
</div>

<style>
	.ring {
		position: relative;
		width: 240px;
		height: 240px;
	}
	svg {
		transform: rotate(-90deg);
		display: block;
	}
	circle {
		fill: none;
	}
	.track {
		stroke: var(--slab-2);
		stroke-width: 18;
	}
	.arc {
		stroke: var(--plate);
		stroke-width: 18;
		transition: stroke-dashoffset 1s linear;
	}
	.arc.ok {
		stroke: var(--ok);
	}
	.ticks {
		stroke: var(--line);
		stroke-width: 2;
		stroke-dasharray: 2 6.9;
	}
	.center {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		text-align: center;
	}
	.lbl {
		font: 500 11px/1.25 var(--f-mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--dust);
	}
	.time {
		font: 800 88px/0.9 var(--f-display);
		font-variant-numeric: tabular-nums;
		margin-top: 4px;
	}
	.time.ok {
		color: var(--ok);
	}
	.time.over {
		color: var(--dust);
	}
	.sub {
		font: 500 12px var(--f-mono);
		color: var(--dust);
	}
</style>
